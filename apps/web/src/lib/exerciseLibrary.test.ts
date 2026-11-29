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
  type GoalCollection,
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
  targetPerWeek: 3,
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
  it('summarises the weekly target, 14-day count and status', () => {
    expect(secondaryLine(st('a', { status14: 'needs_attention' }))).toBe(
      '3× a week · 3/6 in 14 days · Needs attention',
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

describe('suggestions (goal-driven)', () => {
  const today = '2026-11-25'; // Wednesday: 5 days left in the week
  const coll = (
    id: string,
    name: string,
    over: Partial<GoalCollection> = {},
  ): GoalCollection => ({
    id,
    name,
    weeklyTarget: 1,
    priority: 3,
    sleeping: false,
    weekDays: [],
    ...over,
  });
  const run = (
    list: ReturnType<typeof ex>[],
    stats: LibraryStats[],
    collections: GoalCollection[] = [],
    exclude: string[] = [],
  ) =>
    suggestionsFor(list, statsLookup(stats), {
      collections,
      today,
      exclude,
    }).map((s) => [s.exercise.id, s.reasons] as const);

  it('suggests outstanding individual targets with progress', () => {
    expect(run([ex('a', 'A', 3, [], 2)], [st('a', { weekCount: 1 })])).toEqual([
      ['a', ['1/2 this week']],
    ]);
  });

  it('keeps a target-0 exercise eligible through an outstanding collection goal', () => {
    expect(
      run(
        [ex('a', 'A', 3, [['hip', 'Hip Rotation']], 0)],
        [st('a')],
        [coll('hip', 'Hip Rotation')],
      ),
    ).toEqual([['a', ['Hip Rotation goal']]]);
  });

  it('favors breadth: the next pick covers a goal the earlier ones did not', () => {
    const list = [
      ex('a1', 'A1', 5, [['a', 'A']], 0),
      ex('a2', 'A2', 4, [['a', 'A']], 0),
      ex('b1', 'B1', 1, [['b', 'B']], 0),
    ];
    const stats = list.map((e) => st(e.id));
    expect(
      run(list, stats, [coll('a', 'A'), coll('b', 'B')]).map(([id]) => id),
    ).toEqual(['a1', 'b1']);
  });

  it('ranks an exercise that advances several goals first, without summing priorities', () => {
    const list = [
      ex('solo', 'Solo', 5, [['a', 'A']], 0),
      ex(
        'both',
        'Both',
        1,
        [
          ['a', 'A'],
          ['b', 'B'],
        ],
        0,
      ),
    ];
    const stats = list.map((e) => st(e.id));
    expect(run(list, stats, [coll('a', 'A'), coll('b', 'B')])[0][0]).toBe(
      'both',
    );
  });

  it('excludes priority 0 and sleeping entities; a member stays eligible elsewhere', () => {
    const list = [
      ex('p0', 'P0', 0, [['a', 'A']], 0),
      ex(
        'shared',
        'Shared',
        3,
        [
          ['sleepy', 'Sleepy'],
          ['b', 'B'],
        ],
        0,
      ),
      ex('asleep', 'Asleep', 3, [['b', 'B']], 2),
    ];
    const stats = [st('p0'), st('shared'), st('asleep', { sleeping: true })];
    const collections = [
      coll('a', 'A'),
      coll('sleepy', 'Sleepy', { sleeping: true }),
      coll('zero', 'Zero', { priority: 0 }),
      coll('b', 'B'),
    ];
    expect(run(list, stats, collections)).toEqual([['shared', ['B goal']]]);
  });

  it('never suggests what is already on Today', () => {
    const list = [ex('a', 'A', 3, [], 2)];
    expect(run(list, [st('a')], [], ['a'])).toEqual([]);
  });

  it('once every goal is met, offers a few discretionary picks by priority and recency', () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id, i) =>
      ex(id, id.toUpperCase(), i === 0 ? 1 : 3, [], 0),
    );
    const stats = [
      st('a'),
      st('b', { lastCompletedDate: '2026-11-24' }),
      st('c', { lastCompletedDate: '2026-11-10' }),
      st('d'),
      st('e', { lastCompletedDate: '2026-11-20' }),
    ];
    const met = [coll('x', 'X', { weekDays: ['2026-11-24'] })];
    const result = run(list, stats, met);
    expect(result).toHaveLength(4);
    // Priority 3 first; among them never-practised, then longest ago.
    expect(result.map(([id]) => id)).toEqual(['d', 'c', 'e', 'b']);
    expect(result[1][1]).toEqual(['Last practiced 15 days ago']);
  });
});
