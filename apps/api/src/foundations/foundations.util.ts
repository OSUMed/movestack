import type { FoundationExerciseDef } from './foundations.data.js';

/** Case, punctuation and "&"/"and" insensitive, so "Copenhagen Plank" and
 * "copenhagen plank" are the same exercise. */
export function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const STOP = new Set([
  'and',
  'the',
  'a',
  'with',
  'w',
  'on',
  'of',
  'to',
  'min',
  'exercise',
  'exercises',
  'variations',
]);

function tokens(name: string) {
  return new Set(
    normalizeName(name)
      .split(' ')
      .map((t) =>
        t.endsWith('ies')
          ? `${t.slice(0, -3)}y`
          : t.endsWith('s') && !t.endsWith('ss')
            ? t.slice(0, -1)
            : t,
      )
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );
}

function overlap(a: string, b: string) {
  const x = tokens(a);
  const y = tokens(b);
  if (x.size === 0 || y.size === 0) return 0;
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  return shared / Math.min(x.size, y.size);
}

export interface LibraryExercise {
  id: string;
  name: string;
  foundationKey?: string;
}

export type ExerciseMatch =
  | { kind: 'key'; id: string; name: string }
  | { kind: 'alias'; id: string; name: string }
  | { kind: 'ambiguous'; candidates: { id: string; name: string }[] }
  | { kind: 'none' };

/**
 * How a pack exercise relates to the user's library, most certain first:
 * one the pack installed before (stable key), then a curated alias or the
 * same name, then near-misses that are flagged rather than merged - a
 * person decides those, never a string heuristic.
 */
export function matchExercise(
  def: FoundationExerciseDef,
  library: LibraryExercise[],
): ExerciseMatch {
  const byKey = library.find((e) => e.foundationKey === def.key);
  if (byKey) return { kind: 'key', id: byKey.id, name: byKey.name };

  for (const wanted of [...(def.aliases ?? []), def.name]) {
    const n = normalizeName(wanted);
    // Another pack exercise's key already claims this one.
    const hit = library.find(
      (e) => normalizeName(e.name) === n && !e.foundationKey,
    );
    if (hit) return { kind: 'alias', id: hit.id, name: hit.name };
  }

  const candidates = library
    .filter((e) => !e.foundationKey)
    .map((e) => ({ e, score: overlap(def.name, e.name) }))
    .filter(({ score }) => score >= 0.6)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ e }) => ({ id: e.id, name: e.name }));
  return candidates.length > 0
    ? { kind: 'ambiguous', candidates }
    : { kind: 'none' };
}

export interface CollectionCoverage {
  key: string;
  collectionId: string;
  name: string;
  priority: number;
  weeklyTarget: number;
  /** Distinct practice days this week from any member exercise. */
  practiceDays: number;
  covered: boolean;
  /** Most recent practice day ever (YYYY-MM-DD), or null. */
  lastPracticed: string | null;
  /** Something covering it is planned for the rest of this week. */
  scheduled: boolean;
  /** Sleeping: its goal is suspended. */
  sleeping?: boolean;
  /** Has an active goal (awake, weekly target above 0). */
  active?: boolean;
}

export interface WorkoutCandidate {
  workoutId: string;
  name: string;
  collectionKeys: string[];
  exerciseCount: number;
}

export interface WorkoutRecommendation {
  workoutId: string;
  name: string;
  exerciseCount: number;
  collectionKeys: string[];
  reason: string;
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000,
  );

/** Urgency of an uncovered collection: priority first, then how long it's
 * been since it was practised at all (never = most), halved when practice
 * for it is already planned this week. */
function urgency(c: CollectionCoverage, today: string) {
  const idle = c.lastPracticed
    ? Math.min(28, daysBetween(c.lastPracticed, today))
    : 28;
  const base = c.priority * 10 + idle / 4;
  return c.scheduled ? base / 2 : base;
}

function joinNames(names: string[]) {
  return names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Up to `limit` complete workouts that address uncovered Foundation
 * collections. Greedy for breadth: each pick must reach at least one
 * uncovered collection the earlier picks didn't. Workouts already planned
 * this week are never suggested again; scheduling isn't coverage, but it
 * does lower a collection's urgency.
 */
export function recommendWorkouts(input: {
  coverage: CollectionCoverage[];
  workouts: WorkoutCandidate[];
  scheduledWorkoutIds: Set<string>;
  today: string;
  limit?: number;
}): WorkoutRecommendation[] {
  const limit = input.limit ?? 3;
  const byKey = new Map(input.coverage.map((c) => [c.key, c]));
  // Only outstanding active goals drive suggestions; sleeping, target-0 and
  // priority-0 collections never generate them.
  const uncovered = (key: string) => {
    const c = byKey.get(key);
    return c && !c.covered && c.active !== false && c.priority > 0 ? c : null;
  };
  const addressed = new Set<string>();
  const picks: WorkoutRecommendation[] = [];
  const pool = input.workouts.filter(
    (w) => !input.scheduledWorkoutIds.has(w.workoutId) && w.exerciseCount > 0,
  );

  while (picks.length < limit) {
    let best: {
      w: WorkoutCandidate;
      score: number;
      reach: CollectionCoverage[];
    } | null = null;
    for (const w of pool) {
      if (picks.some((p) => p.workoutId === w.workoutId)) continue;
      const reach = w.collectionKeys
        .map(uncovered)
        .filter((c): c is CollectionCoverage => !!c && !addressed.has(c.key));
      if (reach.length === 0) continue;
      // The most urgent collection dominates; extra reach is a tiebreaker,
      // so a focused workout for a neglected area beats a broad one.
      const top = Math.max(...reach.map((c) => urgency(c, input.today)));
      const score = top + (reach.length - 1) * 2;
      if (!best || score > best.score) best = { w, score, reach };
    }
    if (!best) break;
    for (const c of best.reach) addressed.add(c.key);
    const ordered = [...best.reach].sort(
      (a, b) => urgency(b, input.today) - urgency(a, input.today),
    );
    const lead = ordered[0];
    const reason =
      !lead.lastPracticed && lead.priority >= 5
        ? `${lead.name} - high-priority foundation awaiting practice`
        : `${joinNames(ordered.slice(0, 2).map((c) => c.name))} not yet covered this week`;
    picks.push({
      workoutId: best.w.workoutId,
      name: best.w.name,
      exerciseCount: best.w.exerciseCount,
      collectionKeys: best.w.collectionKeys,
      reason,
    });
  }
  return picks;
}

/** Monday of the week containing `date` - the same week Postgres's
 * date_trunc('week') (and so the existing practice stats) uses. */
export function weekStart(date: string) {
  const d = new Date(`${date}T12:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}
