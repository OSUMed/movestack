import { describe, expect, it } from 'vitest';
import {
  filterAnalytics,
  nextSort,
  sortAnalytics,
  ANALYTICS_SORT_OPTIONS,
  comparisonText,
  withCollectionFallback,
  type AnalyticsExercise,
  type AnalyticsResponse,
} from './analyticsTable';

const row = (
  exerciseId: string,
  name: string,
  over: Partial<AnalyticsExercise> = {},
): AnalyticsExercise => ({
  exerciseId,
  name,
  priority: 3,
  frequency: 'three_per_week',
  sleeping: false,
  expected: 6,
  current: 3,
  previous: 2,
  delta: 1,
  pace: 'behind',
  goalFulfillment: 50,
  previousGoalFulfillment: 33,
  insufficientHistory: false,
  ...over,
});

describe('analytics table', () => {
  const rows = [
    row('a', 'Arch', { current: 6, pace: 'good', delta: -1 }),
    row('b', 'Bridge', { current: 1, delta: 3 }),
    row('c', 'Cat', { expected: 0, current: 2, pace: 'no_target', delta: 0 }),
  ];

  it('filters by name, collection and pace', () => {
    const memberships: Record<string, { id: string }[]> = {
      a: [{ id: 'hips' }],
    };
    const of = (id: string) => memberships[id] ?? [];
    expect(
      filterAnalytics(
        rows,
        { search: 'br', collectionId: null, pace: 'all' },
        of,
      ).map((r) => r.exerciseId),
    ).toEqual(['b']);
    expect(
      filterAnalytics(
        rows,
        { search: '', collectionId: 'hips', pace: 'all' },
        of,
      ).map((r) => r.exerciseId),
    ).toEqual(['a']);
    expect(
      filterAnalytics(
        rows,
        { search: '', collectionId: null, pace: 'behind' },
        of,
      ).map((r) => r.exerciseId),
    ).toEqual(['b']);
  });

  it('sorts by change and by name', () => {
    expect(
      sortAnalytics(rows, 'delta', false).map((r) => r.exerciseId),
    ).toEqual(['b', 'c', 'a']);
    expect(sortAnalytics(rows, 'name', true).map((r) => r.exerciseId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('keeps the web shortfall order: descending lists the smallest shortfall first', () => {
    // Shortfalls: a 0, b 5, c -2.
    expect(
      sortAnalytics(rows, 'shortfall', false).map((r) => r.exerciseId),
    ).toEqual(['c', 'a', 'b']);
    expect(
      sortAnalytics(rows, 'shortfall', true).map((r) => r.exerciseId),
    ).toEqual(['b', 'a', 'c']);
  });

  it('flips direction on the same key and starts new keys descending (Name ascending)', () => {
    expect(nextSort({ key: 'current', asc: false }, 'current')).toEqual({
      key: 'current',
      asc: true,
    });
    expect(nextSort({ key: 'current', asc: true }, 'pace')).toEqual({
      key: 'pace',
      asc: false,
    });
    expect(nextSort({ key: 'pace', asc: false }, 'name')).toEqual({
      key: 'name',
      asc: true,
    });
  });
});

describe('sort options', () => {
  const attention = ANALYTICS_SORT_OPTIONS.find((o) => o.id === 'attention')!;
  const rows = [
    row('a', 'A', { expected: 6, current: 6, priority: 1 }),
    row('b', 'B', { expected: 6, current: 1, priority: 2 }),
    row('c', 'C', { expected: 6, current: 1, priority: 5 }),
  ];

  it('the default lists the biggest shortfall first, ties to higher priority', () => {
    const sorted = sortAnalytics(rows, attention.key, attention.asc);
    expect(sorted.map((r) => r.exerciseId)).toEqual(['c', 'b', 'a']);
  });

  it('every option has a unique id', () => {
    const ids = ANALYTICS_SORT_OPTIONS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('collection fallback', () => {
  const base = (over: Partial<AnalyticsExercise>[]): AnalyticsResponse => ({
    days: 14 as const,
    exercises: over.map((o, i) =>
      row(`e${i}`, `E${i}`, { pace: 'no_target', goalFulfillment: null, ...o }),
    ),
    collections: [
      {
        id: 'c',
        name: 'C',
        exerciseCount: over.length,
        score: null,
        previousScore: null,
        deltaPp: null,
      },
    ],
  });

  it('scores a collection with no targets against 5 practices a week, scaled', () => {
    const res = withCollectionFallback(
      base([
        { current: 4, previous: 2 },
        { current: 3, previous: 1 },
      ]),
      5,
      () => [{ id: 'c' }],
    );
    expect(res.collections[0]).toMatchObject({
      practices: 7,
      target: 10,
      score: 70,
      previousScore: 30,
      deltaPp: 40,
      usesDefaultTarget: true,
    });
  });

  it('never replaces a score the API already computed', () => {
    const scored = base([{ current: 4 }]);
    scored.collections[0] = {
      ...scored.collections[0],
      score: 83,
      previousScore: 80,
      deltaPp: 3,
    };
    const res = withCollectionFallback(scored, 5, () => [{ id: 'c' }]);
    expect(res.collections[0]).toEqual(scored.collections[0]);
  });

  it('shows no change when a member is new, and ignores empty collections', () => {
    const res = withCollectionFallback(
      base([{ current: 4, previous: 2, insufficientHistory: true }]),
      5,
      () => [{ id: 'c' }],
    );
    expect(res.collections[0].deltaPp).toBeNull();
    expect(res.collections[0].score).toBe(40);
    const empty = withCollectionFallback(base([{ current: 4 }]), 5, () => []);
    expect(empty.collections[0].score).toBeNull();
  });

  it('caps at 100%', () => {
    const res = withCollectionFallback(base([{ current: 20 }]), 5, () => [
      { id: 'c' },
    ]);
    expect(res.collections[0].score).toBe(100);
  });
});

describe('comparison wording', () => {
  it('is readable, and silent when there is nothing to compare', () => {
    expect(comparisonText(6.4, 14)).toBe('+6 points vs previous 14 days');
    expect(comparisonText(-4, 7)).toBe('\u22124 points vs previous 7 days');
    expect(comparisonText(1, 28)).toBe('+1 point vs previous 28 days');
    expect(comparisonText(0.2, 14)).toBe('Same as previous 14 days');
    expect(comparisonText(null, 14)).toBeNull();
  });
});
