import type { Frequency } from './frequency';
import { FREQUENCY_LABELS } from './frequency';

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
  frequency: Frequency;
  expected14: number | null;
  days14: number;
  expected28: number | null;
  days28: number;
  status14: PracticeStatus;
  status28: PracticeStatus;
  dueToday: boolean;
  latest: string | null;
  weekCount: number;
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

/** "Daily · 9/14 in 14 days · On track" - or just the frequency if nothing's
 * tracked yet. */
export function secondaryLine(stats: LibraryStats | undefined): string {
  if (!stats) return '';
  const parts: string[] = [];
  if (stats.frequency && FREQUENCY_LABELS[stats.frequency]) {
    parts.push(FREQUENCY_LABELS[stats.frequency]);
  }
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

/** "Suggested for Today": exercises that are due, or behind their 14- or
 * 28-day target, with the reasons, highest priority first. Recommendations
 * only - nothing is scheduled until the user chooses. Priority 0 opts an
 * exercise out of suggestions; it stays everywhere else. */
export function suggestionsFor<E extends LibraryExercise>(
  exercises: readonly E[],
  stat: StatsLookup,
  {
    exclude = [],
    limit = 8,
  }: { exclude?: readonly string[]; limit?: number } = {},
): Suggestion<E>[] {
  return exercises
    .filter((e) => e.priority > 0 && !exclude.includes(e.id))
    .map((e) => {
      const s = stat(e.id);
      if (!s) return null;
      const reasons: string[] = [];
      if (s.dueToday) reasons.push('Due today');
      if (s.status14 === 'needs_attention') {
        reasons.push(`${s.days14}/${s.expected14} in the last 14 days`);
      }
      if (s.status28 === 'needs_attention') {
        reasons.push(`${s.days28}/${s.expected28} in the last 28 days`);
      }
      return reasons.length > 0 ? { exercise: e, reasons } : null;
    })
    .filter((x): x is Suggestion<E> => x !== null)
    .sort((a, b) => b.exercise.priority - a.exercise.priority)
    .slice(0, limit);
}
