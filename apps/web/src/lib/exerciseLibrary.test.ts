import { describe, expect, it } from 'vitest';
import {
  adherence14,
  collectionsIn,
  filterExercises,
  groupByCollection,
  secondaryLine,
  sortExercises,
  statsLookup,
  suggestionsFor,
  UNCATEGORIZED,
  type LibraryStats,
} from './exerciseLibrary';

const ex = (
  id: string,
  name: string,
  priority: number,
  collections: [string, string][] = [],
  targetPerWeek = 3,
) => ({
  id,
  name,
  priority,
  targetPerWeek,
  collectionExercises: collections.map(([cid, cname]) => ({
    collection: { id: cid, name: cname },
  })),
});

const st = (
  exerciseId: string,
  over: Partial<LibraryStats> = {},
): LibraryStats => ({
  exerciseId,
  frequency: 'three_per_week',
  expected14: 6,
  days14: 3,
  status14: 'on_track',
  status28: 'on_track',
  dueToday: false,
  latest: null,
  weekCount: 0,
  expected28: 12,
  days28: 6,
  ...over,
});

describe('secondaryLine and adherence', () => {
  it('summarises frequency, 14-day count and status', () => {
    expect(secondaryLine(st('a', { status14: 'needs_attention' }))).toBe(
      '3x/week · 3/6 in 14 days · Needs attention',
    );
    expect(secondaryLine(undefined)).toBe('');
    expect(adherence14(st('a'))).toBe(50);
    expect(adherence14(st('a', { expected14: null }))).toBeNull();
  });
});

describe('sorting', () => {
  const list = [ex('a', 'Bridge', 2), ex('b', 'Arch', 5), ex('c', 'Cat', 5)];
  it('sorts by priority then name by default', () => {
    expect(
      sortExercises(list, 'priority', () => undefined).map((e) => e.id),
    ).toEqual(['b', 'c', 'a']);
  });
  it('sorts by how far behind the 14-day target', () => {
    const stat = statsLookup([
      st('a', { expected14: 6, days14: 1 }),
      st('b', { expected14: 6, days14: 5 }),
      st('c', { expected14: null }),
    ]);
    expect(sortExercises(list, 'behind14', stat).map((e) => e.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
  it('puts exercises below their weekly target first', () => {
    const stat = statsLookup([
      st('a', { weekCount: 0 }),
      st('b', { weekCount: 3 }),
      st('c', { weekCount: 3 }),
    ]);
    expect(sortExercises(list, 'target', stat)[0].id).toBe('a');
  });
  it('sorts by most and least recently practiced', () => {
    const stat = statsLookup([
      st('a', { latest: '2026-11-20T10:00:00Z' }),
      st('b', { latest: '2026-11-26T10:00:00Z' }),
    ]);
    expect(sortExercises(list, 'recent', stat)[0].id).toBe('b');
    expect(sortExercises(list, 'least', stat)[0].id).toBe('c');
  });
});

describe('filtering and grouping', () => {
  const list = [
    ex('a', 'A', 1, [['c1', 'Hips']]),
    ex('b', 'B', 1, [
      ['c1', 'Hips'],
      ['c2', 'Shoulders'],
    ]),
    ex('c', 'C', 1),
  ];
  const stat = statsLookup([
    st('a', { dueToday: true }),
    st('b', { status28: 'needs_attention' }),
  ]);
  it('filters by collection and status', () => {
    expect(
      filterExercises(list, { collectionId: 'c2', status: 'all' }, stat).map(
        (e) => e.id,
      ),
    ).toEqual(['b']);
    expect(
      filterExercises(list, { collectionId: null, status: 'due' }, stat).map(
        (e) => e.id,
      ),
    ).toEqual(['a']);
    expect(
      filterExercises(
        list,
        { collectionId: null, status: 'attention28' },
        stat,
      ).map((e) => e.id),
    ).toEqual(['b']);
  });
  it('groups by collection alphabetically with Uncategorized last', () => {
    const groups = groupByCollection(list, (g) => g);
    expect(groups.map((g) => g.name)).toEqual([
      'Hips',
      'Shoulders',
      'Uncategorized',
    ]);
    expect(groups[2].key).toBe(UNCATEGORIZED);
    // An exercise in two collections appears in both.
    expect(groups[0].exercises.map((e) => e.id)).toEqual(['a', 'b']);
    expect(groups[1].exercises.map((e) => e.id)).toEqual(['b']);
  });
  it('lists the collections present', () => {
    expect(collectionsIn(list)).toEqual([
      { id: 'c1', name: 'Hips' },
      { id: 'c2', name: 'Shoulders' },
    ]);
  });
});

describe('suggestions', () => {
  it('suggests due and behind exercises with reasons, by priority, excluding some', () => {
    const list = [
      ex('a', 'A', 1),
      ex('b', 'B', 5),
      ex('c', 'C', 3),
      ex('d', 'D', 4),
    ];
    const stat = statsLookup([
      st('a', { dueToday: true }),
      st('b', { status14: 'needs_attention', days14: 2, expected14: 6 }),
      st('c'),
      st('d', { dueToday: true }),
    ]);
    const result = suggestionsFor(list, stat, { exclude: ['d'] });
    expect(result.map((s) => s.exercise.id)).toEqual(['b', 'a']);
    expect(result[0].reasons).toEqual(['2/6 in the last 14 days']);
    expect(result[1].reasons).toEqual(['Due today']);
  });

  it('never suggests priority 0, even when due or behind', () => {
    const list = [ex('a', 'A', 0), ex('b', 'B', 1)];
    const stat = statsLookup([
      st('a', { dueToday: true }),
      st('b', { dueToday: true }),
    ]);
    expect(suggestionsFor(list, stat).map((s) => s.exercise.id)).toEqual(['b']);
  });
});
