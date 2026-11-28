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
  frequency: string;
  sleeping: boolean;
  expected: number;
  current: number;
  previous: number;
  delta: number;
  pace: AnalyticsPace;
  goalFulfillment: number | null;
  previousGoalFulfillment: number | null;
  insufficientHistory: boolean;
  /** Measured against the default weekly target (see withDefaultTarget). */
  defaultTarget?: boolean;
}

export interface AnalyticsCollection {
  id: string;
  name: string;
  exerciseCount: number;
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
  | 'shortfall'
  | 'name'
  | 'current'
  | 'delta'
  | 'pace'
  | 'frequency'
  | 'priority';

export const ANALYTICS_SORTS: { value: AnalyticsSortKey; label: string }[] = [
  { value: 'shortfall', label: 'Shortfall' },
  { value: 'name', label: 'Name' },
  { value: 'current', label: 'Days practiced' },
  { value: 'delta', label: 'Change' },
  { value: 'pace', label: 'Pace' },
  { value: 'frequency', label: 'Frequency' },
  { value: 'priority', label: 'Priority' },
];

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
      case 'frequency':
        cmp = a.frequency.localeCompare(b.frequency);
        break;
      case 'priority':
        cmp = a.priority - b.priority;
        break;
      case 'shortfall':
      default: {
        cmp = b.expected - b.current - (a.expected - a.current);
        if (cmp === 0) cmp = a.priority - b.priority;
        break;
      }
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

/** Practice days a week assumed for exercises without a target of their own,
 * where a screen opts in (mobile Analytics, for now). */
export const DEFAULT_WEEKLY_TARGET = 5;

const fulfillment = (actual: number, expected: number) =>
  Math.min(actual / expected, 1) * 100;
const average = (values: number[]) =>
  values.length === 0
    ? null
    : values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Gives exercises with no target a default of `perWeek` practice days a
 * week, scaled to the window, and recomputes the collection scores the same
 * way the API does: each exercise capped at 100%, then averaged, ignoring
 * any still without a target, and previous windows only for exercises with
 * enough history.
 */
export function withDefaultTarget(
  res: AnalyticsResponse,
  perWeek: number,
  collectionsOf: (exerciseId: string) => readonly { id: string }[],
): AnalyticsResponse {
  const expected = Math.round((perWeek * res.days) / 7);
  if (expected <= 0) return res;
  const exercises = res.exercises.map((e): AnalyticsExercise => {
    if (e.pace !== 'no_target') return e;
    return {
      ...e,
      expected,
      pace: e.current >= expected ? 'good' : 'behind',
      goalFulfillment: fulfillment(e.current, expected),
      previousGoalFulfillment: fulfillment(e.previous, expected),
      defaultTarget: true,
    };
  });
  const collections = res.collections.map((c): AnalyticsCollection => {
    const members = exercises.filter((e) =>
      collectionsOf(e.exerciseId).some((m) => m.id === c.id),
    );
    const score = average(
      members
        .map((e) => e.goalFulfillment)
        .filter((v): v is number => v != null),
    );
    const previousScore = average(
      members
        .filter((e) => !e.insufficientHistory)
        .map((e) => e.previousGoalFulfillment)
        .filter((v): v is number => v != null),
    );
    return {
      ...c,
      score,
      previousScore,
      deltaPp:
        score != null && previousScore != null ? score - previousScore : null,
    };
  });
  return { ...res, exercises, collections };
}
