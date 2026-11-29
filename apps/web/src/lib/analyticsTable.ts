/**
 * Analytics: the response types and the exercise table's filter and sort
 * rules, shared by the web Analytics page and the mobile Analytics screen.
 * The numbers themselves are computed by the API
 * (apps/api/src/practice/practice.service.ts#analytics).
 */

export type AnalyticsPace = 'good' | 'behind' | 'no_target';
export type AnalyticsDays = 7 | 14 | 28;

export interface AnalyticsExercise {
  exerciseId: string;
  name: string;
  priority: number;
  /** Weekly Target, 0-7; `expected` scales it to the window. */
  targetPerWeek: number;
  sleeping: boolean;
  expected: number;
  current: number;
  previous: number;
  delta: number;
  pace: AnalyticsPace;
  goalFulfillment: number | null;
  previousGoalFulfillment: number | null;
  insufficientHistory: boolean;
}

export interface AnalyticsCollection {
  id: string;
  name: string;
  exerciseCount: number;
  /** The collection's own Weekly Target; 0 = no goal (no hidden default). */
  weeklyTarget?: number;
  priority?: number;
  sleeping?: boolean;
  /** Distinct practice days expected in the window from the weekly target. */
  expected?: number;
  /** Distinct practice days from its exercises in the window - activity,
   * reported whether or not there is a goal. */
  activeDays?: number;
  previousActiveDays?: number;
  /** Goal achievement, capped at 100%; null without an active goal. */
  score: number | null;
  previousScore: number | null;
  deltaPp: number | null;
}

export interface AnalyticsResponse {
  days: AnalyticsDays;
  exercises: AnalyticsExercise[];
  collections: AnalyticsCollection[];
}

export const ANALYTICS_PERIODS: AnalyticsDays[] = [7, 14, 28];

export const PACE_LABEL: Record<AnalyticsPace, string> = {
  good: 'Good pace',
  behind: 'Behind',
  no_target: 'No target',
};

export const PACE_RANK: Record<AnalyticsPace, number> = {
  behind: 0,
  no_target: 1,
  good: 2,
};

export type AnalyticsSortKey =
  'shortfall' | 'name' | 'current' | 'delta' | 'pace' | 'target' | 'priority';

export const ANALYTICS_SORTS: { value: AnalyticsSortKey; label: string }[] = [
  { value: 'shortfall', label: 'Shortfall' },
  { value: 'name', label: 'Name' },
  { value: 'current', label: 'Days practiced' },
  { value: 'delta', label: 'Change' },
  { value: 'pace', label: 'Pace' },
  { value: 'target', label: 'Weekly target' },
  { value: 'priority', label: 'Priority' },
];

export interface AnalyticsSortOption {
  id: string;
  label: string;
  key: AnalyticsSortKey;
  asc: boolean;
}

/** Sorts as plain choices, each with its direction decided, so a menu never
 * has to explain ascending and descending. "Needs most attention" is the
 * default: the biggest shortfall against the target comes first. */
export const ANALYTICS_SORT_OPTIONS: AnalyticsSortOption[] = [
  {
    id: 'attention',
    label: 'Needs most attention',
    key: 'shortfall',
    asc: true,
  },
  { id: 'name', label: 'Name', key: 'name', asc: true },
  { id: 'practiced', label: 'Most practice days', key: 'current', asc: false },
  { id: 'improved', label: 'Biggest improvement', key: 'delta', asc: false },
  { id: 'pace', label: 'Behind first', key: 'pace', asc: true },
  { id: 'priority', label: 'Highest priority', key: 'priority', asc: false },
];
export const DEFAULT_ANALYTICS_SORT = 'attention';

export type PaceFilter = 'all' | 'good' | 'behind';

export function filterAnalytics(
  rows: readonly AnalyticsExercise[],
  {
    search,
    collectionId,
    pace,
  }: { search: string; collectionId: string | null; pace: PaceFilter },
  collectionsOf: (exerciseId: string) => readonly { id: string }[],
): AnalyticsExercise[] {
  const q = search.trim().toLowerCase();
  return rows.filter(
    (e) =>
      (!q || e.name.toLowerCase().includes(q)) &&
      (!collectionId ||
        collectionsOf(e.exerciseId).some((c) => c.id === collectionId)) &&
      (pace === 'all' || e.pace === pace),
  );
}

/** The web table's ordering, unchanged. (Note: with the default descending
 * direction, "shortfall" lists the smallest shortfall first.) */
export function sortAnalytics(
  rows: readonly AnalyticsExercise[],
  key: AnalyticsSortKey,
  asc: boolean,
): AnalyticsExercise[] {
  return [...rows].sort((a, b) => {
    let cmp = 0;
    if (key === 'shortfall') {
      // Biggest shortfall first when ascending (the "needs attention" view).
      // Ties go to the higher-priority exercise in either direction.
      cmp = b.expected - b.current - (a.expected - a.current);
      const ordered = asc ? cmp : -cmp;
      return ordered !== 0 ? ordered : b.priority - a.priority;
    }
    switch (key) {
      case 'name':
        cmp = a.name.localeCompare(b.name);
        break;
      case 'current':
        cmp = a.current - b.current;
        break;
      case 'delta':
        cmp = a.delta - b.delta;
        break;
      case 'pace':
        cmp = PACE_RANK[a.pace] - PACE_RANK[b.pace];
        break;
      case 'target':
        cmp = a.targetPerWeek - b.targetPerWeek;
        break;
      case 'priority':
        cmp = a.priority - b.priority;
        break;
    }
    return asc ? cmp : -cmp;
  });
}

/** Tapping a sort: the same key flips direction; a new key starts
 * descending, except Name, which starts A to Z. */
export function nextSort(
  current: { key: AnalyticsSortKey; asc: boolean },
  key: AnalyticsSortKey,
): { key: AnalyticsSortKey; asc: boolean } {
  return key === current.key
    ? { key, asc: !current.asc }
    : { key, asc: key === 'name' };
}

const signedPoints = (n: number) =>
  n > 0
    ? `+${Math.round(n)}`
    : n < 0
      ? `\u2212${Math.abs(Math.round(n))}`
      : '0';

/** "+6 points vs previous 14 days", "Same as previous 14 days", or null
 * when there is nothing fair to compare with. */
export function comparisonText(
  deltaPp: number | null | undefined,
  days: number,
): string | null {
  if (deltaPp == null) return null;
  const rounded = Math.round(deltaPp);
  if (rounded === 0) return `Same as previous ${days} days`;
  const points = Math.abs(rounded) === 1 ? 'point' : 'points';
  return `${signedPoints(rounded)} ${points} vs previous ${days} days`;
}
