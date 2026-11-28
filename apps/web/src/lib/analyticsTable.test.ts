import { describe, expect, it } from 'vitest';
import {
  filterAnalytics,
  nextSort,
  sortAnalytics,
  type AnalyticsExercise,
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
