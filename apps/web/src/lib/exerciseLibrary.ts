import { weeklyTargetLabel } from './weeklyTarget';

/**
 * The exercise library's browsing rules - filtering, sorting, grouping by
 * collection, and the one-line status summary - shared by the web
 * Exercises page and the mobile Library so both always agree. Pure
 * functions with no app dependencies.
 */

type PracticeStatus =
  'on_track' | 'needs_attention' | 'no_target' | 'not_started';

/** The subset of the practice stats endpoint the library reads. */
export interface LibraryStats {
  exerciseId: string;
  targetPerWeek: number;
  expected14: number | null;
  days14: number;
  expected28: number | null;
  days28: number;
  status14: PracticeStatus;
  status28: PracticeStatus;
  dueToday: boolean;
  latest: string | null;
  weekCount: number;
  /** Most recent completed day (YYYY-MM-DD), for recency. */
  lastCompletedDate?: string | null;
  /** Sleeping: no goal and never suggested. */
  sleeping?: boolean;
}

/** The subset of an exercise the library reads. */
export interface LibraryExercise {
  id: string;
  name: string;
  priority: number;
  targetPerWeek: number;
  collectionExercises?: { collection: { id: string; name: string } }[];
}

export const STATUS_FILTERS = [
  'all',
  'due',
  'attention14',
  'attention28',
] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];
export const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'All exercises',
  due: 'Due today',
  attention14: 'Needs attention - 14 days',
  attention28: 'Needs attention - 28 days',
};

export const SORTS = [
  { value: 'priority', label: 'Priority' },
  { value: 'behind14', label: 'Most behind target (14 days)' },
  { value: 'target', label: 'Below weekly target' },
  { value: 'recent', label: 'Most recently practiced' },
  { value: 'least', label: 'Least recently practiced' },
  { value: 'name', label: 'Name' },
] as const;
export type SortKey = (typeof SORTS)[number]['value'];

export const UNCATEGORIZED = '__uncategorized__';

export type StatsLookup<S extends LibraryStats = LibraryStats> = (
  exerciseId: string,
) => S | undefined;

/** Index stats by exercise id, for O(1) lookups while sorting. */
export function statsLookup<S extends LibraryStats>(
  stats: readonly S[] | undefined,
): StatsLookup<S> {
  const byId = new Map((stats ?? []).map((s) => [s.exerciseId, s]));
  return (id) => byId.get(id);
}

/** "2× a week · 3/4 in 14 days · On track" - or just the weekly target if
 * nothing's tracked yet. */
export function secondaryLine(stats: LibraryStats | undefined): string {
  if (!stats) return '';
  const parts: string[] = [];
  if (stats.targetPerWeek > 0)
    parts.push(weeklyTargetLabel(stats.targetPerWeek));
  if (stats.expected14 != null && stats.days14 != null) {
    parts.push(`${stats.days14}/${stats.expected14} in 14 days`);
  }
  if (stats.status14 === 'needs_attention') parts.push('Needs attention');
  else if (stats.status14 === 'on_track') parts.push('On track');
  else if (stats.status14 === 'not_started') parts.push('Not started');
  return parts.join(' · ');
}

/** 14-day adherence as a percentage, or null when there's no target. */
export function adherence14(stats: LibraryStats | undefined): number | null {
  return stats?.expected14 != null && stats.expected14 > 0
    ? (stats.days14 / stats.expected14) * 100
    : null;
}

/** Every collection that appears on these exercises, by name. */
export function collectionsIn(
  exercises: readonly LibraryExercise[] | undefined,
): { id: string; name: string }[] {
  const byId = new Map<string, string>();
  for (const e of exercises ?? []) {
    for (const { collection } of e.collectionExercises ?? []) {
      byId.set(collection.id, collection.name);
    }
  }
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function sortExercises<E extends LibraryExercise>(
  list: readonly E[],
  sort: SortKey,
  stat: StatsLookup,
): E[] {
  return [...list].sort((a, b) => {
    const sa = stat(a.id),
      sb = stat(b.id);
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'recent' || sort === 'least') {
      const delta =
        Date.parse(sa?.latest ?? '1970-01-01') -
        Date.parse(sb?.latest ?? '1970-01-01');
      return sort === 'recent' ? -delta : delta;
    }
    if (sort === 'behind14') {
      // How far under the 14-day target each exercise is - a plain deficit,
      // not a weighted score. No target (null) sorts last.
      const deficit = (s?: LibraryStats) =>
        s?.expected14 == null ? -Infinity : s.expected14 - s.days14;
      const delta = deficit(sb) - deficit(sa);
      if (delta !== 0) return delta;
    }
    if (sort === 'target') {
      const belowA =
          a.targetPerWeek > 0 && (sa?.weekCount ?? 0) < a.targetPerWeek,
        belowB = b.targetPerWeek > 0 && (sb?.weekCount ?? 0) < b.targetPerWeek;
      if (belowA !== belowB) return Number(belowB) - Number(belowA);
    }
    return b.priority - a.priority || a.name.localeCompare(b.name);
  });
}

/** Collection and status filters (search is applied by the server). */
export function filterExercises<E extends LibraryExercise>(
  list: readonly E[],
  {
    collectionId,
    status,
  }: { collectionId: string | null; status: StatusFilter },
  stat: StatsLookup,
): E[] {
  return list
    .filter(
      (ex) =>
        !collectionId ||
        ex.collectionExercises?.some((ce) => ce.collection.id === collectionId),
    )
    .filter((ex) => {
      if (status === 'all') return true;
      const s = stat(ex.id);
      if (!s) return false;
      if (status === 'due') return s.dueToday;
      if (status === 'attention14') return s.status14 === 'needs_attention';
      return s.status28 === 'needs_attention';
    });
}

export interface ExerciseGroup<E> {
  key: string;
  name: string;
  exercises: E[];
}

/** Groups by collection, alphabetically, with Uncategorized last. An
 * exercise in several collections appears in each, so anything that acts
 * on a selection must work on unique ids. */
export function groupByCollection<E extends LibraryExercise>(
  list: readonly E[],
  sort: (group: E[]) => E[],
): ExerciseGroup<E>[] {
  const byCollection = new Map<string, ExerciseGroup<E>>();
  const uncategorized: E[] = [];
  for (const ex of list) {
    const memberships = ex.collectionExercises ?? [];
    if (memberships.length === 0) {
      uncategorized.push(ex);
      continue;
    }
    for (const { collection } of memberships) {
      const g = byCollection.get(collection.id) ?? {
        key: collection.id,
        name: collection.name,
        exercises: [],
      };
      g.exercises.push(ex);
      byCollection.set(collection.id, g);
    }
  }
  const sorted = [...byCollection.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const g of sorted) g.exercises = sort(g.exercises);
  if (uncategorized.length > 0) {
    sorted.push({
      key: UNCATEGORIZED,
      name: 'Uncategorized',
      exercises: sort(uncategorized),
    });
  }
  return sorted;
}

export interface Suggestion<E> {
  exercise: E;
  reasons: string[];
}

/** A collection's goal as suggestions read it (from collection progress). */
export interface GoalCollection {
  id: string;
  name: string;
  weeklyTarget: number;
  priority: number;
  sleeping: boolean;
  weekDays: readonly string[];
}

/** Days left in the Monday-Sunday week, today included (Mon 7 ... Sun 1). */
function daysLeftInWeek(today: string | undefined) {
  if (!today) return 7;
  const day = new Date(`${today}T12:00:00Z`).getUTCDay();
  return day === 0 ? 1 : 8 - day;
}

const daysSince = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000,
  );

/**
 * Suggested exercises, simply and predictably: weekly targets set the need,
 * priority the importance, recency the variety.
 *
 * - Outstanding goals are active collections and exercises with a weekly
 *   target not yet met this week (sleeping or priority 0: never). A
 *   collection's urgency grows with what's left against the days left, its
 *   priority, and whether it has had any attention yet.
 * - Picks are greedy for breadth: each next exercise must advance a goal the
 *   earlier picks didn't. Advancing more goals at once ranks first (a
 *   two-for-one), then the most urgent goal, then the exercise's own
 *   priority, then the longest since practised. Priorities are never summed
 *   across memberships. An exercise with target 0 is still eligible through
 *   its collections.
 * - With every goal met, a few discretionary picks by priority and recency.
 */
export function suggestionsFor<E extends LibraryExercise>(
  exercises: readonly E[],
  stat: StatsLookup,
  {
    exclude = [],
    limit = 8,
    collections = [],
    today,
  }: {
    exclude?: readonly string[];
    limit?: number;
    collections?: readonly GoalCollection[];
    today?: string;
  } = {},
): Suggestion<E>[] {
  const left = daysLeftInWeek(today);
  const goals = new Map<string, { name: string; urgency: number }>();
  for (const c of collections) {
    const done = c.weekDays.length;
    if (c.sleeping || c.priority <= 0 || c.weeklyTarget <= 0) continue;
    if (done >= c.weeklyTarget) continue;
    const remaining = c.weeklyTarget - done;
    goals.set(c.id, {
      name: c.name,
      urgency: (remaining / left) * 10 + c.priority + (done === 0 ? 3 : 0),
    });
  }

  const recency = (e: E) => {
    const last = stat(e.id)?.lastCompletedDate;
    return last && today ? daysSince(last, today) : last ? 0 : Infinity;
  };
  const candidates = exercises
    .filter((e) => e.priority > 0 && !exclude.includes(e.id))
    .filter((e) => !stat(e.id)?.sleeping)
    .map((e) => {
      const s = stat(e.id);
      const weekCount = s?.weekCount ?? 0;
      const own =
        e.targetPerWeek > 0 && weekCount < e.targetPerWeek
          ? {
              urgency: ((e.targetPerWeek - weekCount) / left) * 10 + e.priority,
              reason: `${weekCount}/${e.targetPerWeek} this week`,
            }
          : null;
      const via = (e.collectionExercises ?? [])
        .map((ce) => ce.collection.id)
        .filter((id) => goals.has(id));
      return { e, own, via, recency: recency(e) };
    });

  const picks: Suggestion<E>[] = [];
  const addressed = new Set<string>();
  const used = new Set<string>();
  while (picks.length < limit) {
    let best: {
      c: (typeof candidates)[number];
      fresh: string[];
      score: number[];
    } | null = null;
    for (const c of candidates) {
      if (used.has(c.e.id)) continue;
      const fresh = c.via.filter((id) => !addressed.has(id));
      const count = fresh.length + (c.own ? 1 : 0);
      if (count === 0) continue;
      const top = Math.max(
        c.own?.urgency ?? 0,
        ...fresh.map((id) => goals.get(id)!.urgency),
      );
      const score = [count, top, c.e.priority, c.recency];
      if (!best || compareScores(score, best.score) > 0)
        best = { c, fresh, score };
    }
    if (!best) break;
    used.add(best.c.e.id);
    best.fresh.forEach((id) => addressed.add(id));
    const named = [...best.fresh]
      .sort((a, b) => goals.get(b)!.urgency - goals.get(a)!.urgency)
      .map((id) => `${goals.get(id)!.name} goal`);
    picks.push({
      exercise: best.c.e,
      reasons: [
        ...(best.c.own ? [best.c.own.reason] : []),
        ...named.slice(0, 2),
      ],
    });
  }
  const anyOutstanding = goals.size > 0 || candidates.some((c) => c.own);
  if (picks.length > 0 || anyOutstanding) return picks;

  // Every goal met: a few discretionary picks, without new obligations.
  return candidates
    .sort(
      (a, b) =>
        b.e.priority - a.e.priority ||
        b.recency - a.recency ||
        a.e.name.localeCompare(b.e.name),
    )
    .slice(0, Math.min(limit, 4))
    .map(({ e, recency: days }) => ({
      exercise: e,
      reasons: [
        days === Infinity
          ? 'Not practiced yet'
          : days === 0
            ? 'Practiced today'
            : `Last practiced ${days} ${days === 1 ? 'day' : 'days'} ago`,
      ],
    }));
}

/** Lexicographic: higher first at the first difference. */
function compareScores(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
