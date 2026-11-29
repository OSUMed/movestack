import type { Collection, CollectionProgress, Workout } from './types';
import type { WeekExercise } from './weekReflection';

/** Response shapes of apps/api/src/foundations (status, install, overview). */
export interface FoundationsStatus {
  installed: boolean;
  installedVersion: string | null;
  availableVersion: string;
  collectionCount: number;
  totalCollections: number;
}

export interface FoundationsInstallReport {
  dryRun: boolean;
  version: string;
  exercises: {
    key: string;
    name: string;
    action: 'installed' | 'reuse' | 'create';
    exerciseId?: string;
    matchedName?: string;
    flagged?: { id: string; name: string }[];
  }[];
  summary: {
    reuseExercises: number;
    createExercises: number;
    flaggedExercises: number;
    createCollections: number;
    createWorkouts: number;
    addMemberships: number;
  };
}

export interface FoundationCoverage {
  key: string;
  collectionId: string;
  name: string;
  priority: number;
  weeklyTarget: number;
  practiceDays: number;
  covered: boolean;
  lastPracticed: string | null;
  scheduled: boolean;
  /** Sleeping: its goal is suspended. */
  sleeping?: boolean;
  /** Has an active goal (awake, weekly target above 0). */
  active?: boolean;
}

export interface FoundationRecommendation {
  workoutId: string;
  name: string;
  exerciseCount: number;
  exerciseIds: string[];
  collectionKeys: string[];
  reason: string;
}

export interface FoundationsOverview {
  installed: boolean;
  today: string;
  weekStart: string;
  covered: number;
  total: number;
  collections: FoundationCoverage[];
  recommendations: FoundationRecommendation[];
}

/** Keyed by pack exercise key: an existing exercise id to reuse, or
 * 'create' to keep the pack's own exercise separate. */
export type FoundationResolutions = Record<string, string>;

export const isFoundation = (entity: Collection | Workout) =>
  entity.metadata?.foundation?.pack === 'foundations';

/** The Library's "Foundations" pill reuses the single collection filter slot
 * with this value, so nothing else about filtering changes. */
export const FOUNDATIONS_FILTER = '__foundations__';

/** Collections can't belong to other collections, so they filter by their
 * classification instead: curated Foundations, or everything else (Custom). */
export type CollectionKind = 'all' | 'foundations' | 'custom';

export const COLLECTION_KINDS: { value: CollectionKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'foundations', label: 'Foundations' },
  { value: 'custom', label: 'Custom' },
];

export function matchesKind(collection: Collection, kind: CollectionKind) {
  return (
    kind === 'all' || isFoundation(collection) === (kind === 'foundations')
  );
}

/** Ids of the user's Foundation collections. An exercise is a Foundation
 * exercise when it currently belongs to one - so it follows edits to the
 * collections, not the pack's original list. */
export function foundationCollectionIds(collections: Collection[] | undefined) {
  return new Set((collections ?? []).filter(isFoundation).map((c) => c.id));
}

export function inFoundations<
  E extends { collectionExercises?: { collection: { id: string } }[] },
>(exercises: readonly E[], ids: ReadonlySet<string>): E[] {
  return exercises.filter((e) =>
    e.collectionExercises?.some((ce) => ids.has(ce.collection.id)),
  );
}

/** Names of the Foundation collections for a recommendation's keys, in the
 * pack's own order (the overview lists collections that way). */
export function foundationRefs(
  keys: readonly string[],
  coverage: readonly FoundationCoverage[],
) {
  return coverage
    .filter((c) => keys.includes(c.key))
    .map((c) => ({ id: c.collectionId, name: c.name }));
}

export function foundationNames(
  keys: readonly string[],
  coverage: readonly FoundationCoverage[],
) {
  return foundationRefs(keys, coverage).map((c) => c.name);
}

/** The Foundation collections a set of exercises currently belongs to, in
 * order of first appearance. Derived from real memberships, so edits to the
 * workout or the collections are always reflected. */
export function foundationCollectionsOf(
  exerciseIds: readonly string[],
  library: readonly {
    id: string;
    collectionExercises?: { collection: { id: string; name: string } }[];
  }[],
  foundationIds: ReadonlySet<string>,
) {
  const byId = new Map(library.map((e) => [e.id, e]));
  const found = new Map<string, string>();
  for (const id of exerciseIds)
    for (const { collection } of byId.get(id)?.collectionExercises ?? [])
      if (foundationIds.has(collection.id) && !found.has(collection.id))
        found.set(collection.id, collection.name);
  return [...found].map(([id, name]) => ({ id, name }));
}

/** "3 sets · 10 reps" or "45 sec" - what a workout asks of one exercise. */
export function prescription(entry: {
  sets: number | null;
  reps: number | null;
  durationSeconds: number | null;
}) {
  return [
    entry.sets != null ? `${entry.sets} sets` : '',
    entry.reps != null ? `${entry.reps} reps` : '',
    entry.durationSeconds != null ? `${entry.durationSeconds} sec` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The week's goals for the existing weekly progress (weeklyGoal, Weekly
 * Journey, evening summary): every exercise, with its own weekly target
 * (none while sleeping), plus every active collection with a target, from
 * the API's shared collection progress - distinct practice days of its
 * current exercises, so two exercises on one day are one day. Goals are
 * independent and additive; priority plays no part.
 */
export function weekGoals(
  stats: readonly (Omit<WeekExercise, 'id'> & {
    exerciseId: string;
    sleeping?: boolean;
  })[],
  progress: readonly CollectionProgress[] | undefined,
): WeekExercise[] {
  return [
    ...stats.map((s) => ({
      ...s,
      id: s.exerciseId,
      targetPerWeek: s.sleeping ? 0 : s.targetPerWeek,
    })),
    ...(progress ?? [])
      .filter((c) => !c.sleeping && c.weeklyTarget > 0)
      .map((c) => ({
        id: `collection:${c.id}`,
        name: c.name,
        collection: true,
        targetPerWeek: c.weeklyTarget,
        weekCount: c.weekDays.length,
        // One entry however many logs: today is one practice day.
        todayLogs: c.practicedToday ? [true] : [],
        weekDays: c.weekDays,
      })),
  ];
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000,
  );

/** Uncovered this week, most in need first: higher priority, then longest
 * since practised (never = longest). Planned ones sink - they have a plan. */
export function neglectedFoundations(
  collections: FoundationCoverage[],
  today: string,
) {
  const idle = (c: FoundationCoverage) =>
    c.lastPracticed ? daysBetween(c.lastPracticed, today) : Infinity;
  return collections
    .filter((c) => !c.covered && c.active !== false)
    .sort(
      (a, b) =>
        Number(a.scheduled) - Number(b.scheduled) ||
        b.priority - a.priority ||
        idle(b) - idle(a),
    );
}

/** One short line for a coverage row. */
export function coverageLine(c: FoundationCoverage, today: string) {
  if (c.covered)
    return c.practiceDays === 1
      ? 'Covered this week'
      : `Covered ${c.practiceDays} days this week`;
  if (c.sleeping) return 'Sleeping';
  if (c.active === false) return 'No weekly goal';
  if (c.scheduled) return 'Planned this week';
  if (!c.lastPracticed) return 'Not yet covered';
  const days = daysBetween(c.lastPracticed, today);
  return days === 1 ? 'Last active yesterday' : `Last active ${days} days ago`;
}

/** Recommendations Today can still act on: at least one exercise isn't on
 * Today already. */
export function workoutSuggestions(
  recommendations: FoundationRecommendation[],
  todayExerciseIds: string[],
) {
  const onToday = new Set(todayExerciseIds);
  return recommendations.filter((r) =>
    r.exerciseIds.some((id) => !onToday.has(id)),
  );
}

/** "Adds 14 collections and 16 workouts. Reuses 23 of your exercises and
 * adds 42." - what an install would do, in one or two sentences. */
export function installSummary(report: FoundationsInstallReport) {
  const s = report.summary;
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts: string[] = [];
  if (s.createCollections || s.createWorkouts)
    parts.push(
      `Adds ${[
        s.createCollections ? plural(s.createCollections, 'collection') : '',
        s.createWorkouts ? plural(s.createWorkouts, 'workout') : '',
      ]
        .filter(Boolean)
        .join(' and ')}.`,
    );
  if (s.reuseExercises || s.createExercises)
    parts.push(
      [
        s.reuseExercises ? `Reuses ${s.reuseExercises} of your exercises` : '',
        s.createExercises
          ? `${s.reuseExercises ? 'adds' : 'Adds'} ${plural(s.createExercises, 'new exercise')}`
          : '',
      ]
        .filter(Boolean)
        .join(' and ') + '.',
    );
  return parts.length ? parts.join(' ') : 'Everything is already installed.';
}
