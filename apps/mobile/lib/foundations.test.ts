import { describe, expect, it } from 'vitest';
import { eveningSummary } from './eveningSummary';
import { weeklyGoal } from './weekReflection';
import {
  coverageLine,
  weekGoals,
  foundationCollectionsOf,
  matchesKind,
  COLLECTION_KINDS,
  foundationNames,
  foundationRefs,
  prescription,
  foundationCollectionIds,
  inFoundations,
  installSummary,
  isFoundation,
  neglectedFoundations,
  workoutSuggestions,
  type FoundationCoverage,
  type FoundationsInstallReport,
} from './foundations';
import type { Collection, CollectionProgress } from './types';

const today = '2026-11-25';
const cov = (
  key: string,
  over: Partial<FoundationCoverage> = {},
): FoundationCoverage => ({
  key,
  collectionId: key,
  name: key,
  priority: 4,
  weeklyTarget: 1,
  practiceDays: 0,
  covered: false,
  lastPracticed: '2026-11-20',
  scheduled: false,
  ...over,
});

it('recognises Foundation content by its metadata tag', () => {
  expect(
    isFoundation({
      metadata: {
        foundation: { pack: 'foundations', key: 'k', version: '1.0' },
      },
    } as Collection),
  ).toBe(true);
  expect(isFoundation({ metadata: {} } as Collection)).toBe(false);
  expect(isFoundation({} as Collection)).toBe(false);
});

it('orders neglected foundations by plan, priority, then idleness', () => {
  const order = neglectedFoundations(
    [
      cov('covered', { covered: true }),
      cov('planned', { priority: 5, scheduled: true }),
      cov('low', { priority: 3, lastPracticed: null }),
      cov('recent', { lastPracticed: '2026-11-24' }),
      cov('never', { lastPracticed: null }),
    ],
    today,
  ).map((c) => c.key);
  expect(order).toEqual(['never', 'recent', 'low', 'planned']);
});

it('distinguishes sleeping and goal-less foundations from unmet goals', () => {
  expect(coverageLine(cov('a', { sleeping: true, active: false }), today)).toBe(
    'Sleeping',
  );
  expect(
    coverageLine(cov('a', { active: false, weeklyTarget: 0 }), today),
  ).toBe('No weekly goal');
  expect(
    neglectedFoundations(
      [cov('s', { sleeping: true, active: false }), cov('n')],
      today,
    ).map((c) => c.key),
  ).toEqual(['n']);
});

it('describes each coverage state in one line', () => {
  expect(
    coverageLine(cov('a', { covered: true, practiceDays: 1 }), today),
  ).toBe('Covered this week');
  expect(
    coverageLine(cov('a', { covered: true, practiceDays: 2 }), today),
  ).toBe('Covered 2 days this week');
  expect(coverageLine(cov('a', { scheduled: true }), today)).toBe(
    'Planned this week',
  );
  expect(coverageLine(cov('a', { lastPracticed: null }), today)).toBe(
    'Not yet covered',
  );
  expect(coverageLine(cov('a', { lastPracticed: '2026-11-24' }), today)).toBe(
    'Last active yesterday',
  );
  expect(coverageLine(cov('a'), today)).toBe('Last active 5 days ago');
});

it('hides workout suggestions that are already entirely on Today', () => {
  const r = (id: string, exerciseIds: string[]) => ({
    workoutId: id,
    name: id,
    exerciseCount: exerciseIds.length,
    exerciseIds,
    collectionKeys: [],
    reason: '',
  });
  expect(
    workoutSuggestions(
      [r('all', ['a', 'b']), r('some', ['b', 'c'])],
      ['a', 'b'],
    ).map((w) => w.workoutId),
  ).toEqual(['some']);
});

it('summarises an install plan', () => {
  const report = (summary: Partial<FoundationsInstallReport['summary']>) =>
    ({
      summary: {
        reuseExercises: 0,
        createExercises: 0,
        flaggedExercises: 0,
        createCollections: 0,
        createWorkouts: 0,
        addMemberships: 0,
        ...summary,
      },
    }) as FoundationsInstallReport;
  expect(
    installSummary(
      report({
        createCollections: 14,
        createWorkouts: 16,
        reuseExercises: 23,
        createExercises: 42,
      }),
    ),
  ).toBe(
    'Adds 14 collections and 16 workouts. Reuses 23 of your exercises and adds 42 new exercises.',
  );
  expect(installSummary(report({ createExercises: 1 }))).toBe(
    'Adds 1 new exercise.',
  );
  expect(installSummary(report({}))).toBe('Everything is already installed.');
});

it('finds Foundation exercises by their current collection membership', () => {
  const tag = { foundation: { pack: 'foundations', key: 'k', version: '1.0' } };
  const ids = foundationCollectionIds([
    { id: 'f1', metadata: tag },
    { id: 'mine', metadata: {} },
  ] as unknown as Collection[]);
  expect([...ids]).toEqual(['f1']);
  const ex = (id: string, ...collections: string[]) => ({
    id,
    collectionExercises: collections.map((c) => ({ collection: { id: c } })),
  });
  expect(
    inFoundations(
      [ex('a', 'f1'), ex('b', 'mine'), ex('c', 'mine', 'f1'), ex('d')],
      ids,
    ).map((e) => e.id),
  ).toEqual(['a', 'c']);
  expect(foundationCollectionIds(undefined).size).toBe(0);
});

it("names a workout's Foundation collections from its current exercises", () => {
  const lib = [
    {
      id: 'a',
      collectionExercises: [
        { collection: { id: 'mine', name: 'Mine' } },
        { collection: { id: 'f2', name: 'Hip Rotation' } },
      ],
    },
    {
      id: 'b',
      collectionExercises: [{ collection: { id: 'f1', name: 'Foot' } }],
    },
    {
      id: 'c',
      collectionExercises: [{ collection: { id: 'f2', name: 'Hip Rotation' } }],
    },
  ];
  const f = new Set(['f1', 'f2']);
  expect(foundationCollectionsOf(['a', 'b', 'c'], lib, f)).toEqual([
    { id: 'f2', name: 'Hip Rotation' },
    { id: 'f1', name: 'Foot' },
  ]);
  expect(foundationCollectionsOf(['x'], lib, f)).toEqual([]);
});

it('maps recommendation keys to collection ids and names in pack order', () => {
  const coverage = [
    cov('foot', { name: 'Foot & Ankle', collectionId: 'c-foot' }),
    cov('hip', { name: 'Hip', collectionId: 'c-hip' }),
  ];
  expect(foundationRefs(['hip', 'foot'], coverage)).toEqual([
    { id: 'c-foot', name: 'Foot & Ankle' },
    { id: 'c-hip', name: 'Hip' },
  ]);
});

it('maps recommendation keys to names in pack order', () => {
  const coverage = [
    cov('foot', { name: 'Foot & Ankle' }),
    cov('hip', { name: 'Hip' }),
  ];
  expect(foundationNames(['hip', 'foot'], coverage)).toEqual([
    'Foot & Ankle',
    'Hip',
  ]);
  expect(foundationNames([], coverage)).toEqual([]);
});

it('describes what a workout asks of an exercise', () => {
  expect(prescription({ sets: 3, reps: 10, durationSeconds: null })).toBe(
    '3 sets · 10 reps',
  );
  expect(prescription({ sets: null, reps: null, durationSeconds: 45 })).toBe(
    '45 sec',
  );
  expect(prescription({ sets: null, reps: null, durationSeconds: null })).toBe(
    '',
  );
});

describe('unified weekly goals (exercises and collections)', () => {
  const coll = (
    id: string,
    over: Partial<CollectionProgress> = {},
  ): CollectionProgress => ({
    id,
    name:
      id === 'hip-add'
        ? 'Hip Adduction'
        : id === 'hip-rot'
          ? 'Hip Rotation'
          : id,
    weeklyTarget: 1,
    priority: 3,
    sleeping: false,
    foundationKey: id,
    exerciseIds: [],
    weekDays: [],
    practicedToday: false,
    lastPracticed: null,
    ...over,
  });
  const ex = (
    exerciseId: string,
    targetPerWeek: number,
    weekCount = 0,
    today = 0,
    over: { sleeping?: boolean; priority?: number } = {},
  ) => ({
    exerciseId,
    name: exerciseId,
    targetPerWeek,
    weekCount,
    todayLogs: Array.from({ length: today }, () => ({})),
    ...over,
  });
  const fourteen = Array.from({ length: 14 }, (_, i) => coll(`f${i}`));
  const goal = (
    stats: ReturnType<typeof ex>[],
    progress: CollectionProgress[],
  ) => weeklyGoal(weekGoals(stats, progress));

  it('Foundations only: 14 collection targets of 1 make a denominator of 14', () => {
    expect(goal([ex('a', 0)], fourteen)).toEqual({
      total: 14,
      before: 0,
      after: 0,
    });
  });

  it('Hybrid: 14 Foundation targets plus an exercise target of 2 make 16', () => {
    expect(goal([ex('a', 2)], fourteen)!.total).toBe(16);
  });

  it('DIY: three ordinary collections with targets of 2 make 6', () => {
    const diy = ['a', 'b', 'c'].map((id) =>
      coll(id, { weeklyTarget: 2, foundationKey: null }),
    );
    expect(goal([], diy)!.total).toBe(6);
  });

  it('Sleeping a collection removes its target (13); waking restores it (14)', () => {
    const one = fourteen.map((c, i) =>
      i === 0 ? { ...c, sleeping: true } : c,
    );
    expect(goal([], one)!.total).toBe(13);
    expect(goal([], fourteen)!.total).toBe(14);
  });

  it('a sleeping exercise has no goal of its own; target 0 is no goal', () => {
    expect(
      goal([ex('a', 3, 0, 0, { sleeping: true }), ex('b', 0)], []),
    ).toBeNull();
  });

  it('counts a collection once per day from its distinct practice days', () => {
    const progress = [
      coll('hip-rot', { weekDays: ['2026-11-25'], practicedToday: true }),
      ...fourteen.slice(1),
    ];
    expect(goal([], progress)).toEqual({ total: 14, before: 0, after: 1 });
    // Practiced on an earlier day this week: already counted before today.
    const earlier = [coll('hip-rot', { weekDays: ['2026-11-24'] })];
    expect(goal([], earlier)).toEqual({ total: 1, before: 1, after: 1 });
  });

  it('overlapping goals are additive: Copenhagen Plank and Hip Adduction', () => {
    // First completion this week: plank 1/2 and Hip Adduction 1/1 -> 2/3.
    const first = goal(
      [ex('plank', 2, 1, 1)],
      [coll('hip-add', { weekDays: ['2026-11-25'], practicedToday: true })],
    );
    expect(first).toEqual({ total: 3, before: 0, after: 2 });
    // Second completion: plank 2/2, the collection stays capped -> 3/3.
    const second = goal(
      [ex('plank', 2, 2, 2)],
      [coll('hip-add', { weekDays: ['2026-11-25'], practicedToday: true })],
    );
    expect(second).toEqual({ total: 3, before: 0, after: 3 });
  });

  it('caps each goal at its own target, including targets above 1', () => {
    const progress = [
      coll('a', {
        weeklyTarget: 2,
        weekDays: ['d1', 'd2', 'd3'],
        foundationKey: null,
      }),
    ];
    expect(goal([], progress)!.after).toBe(2);
  });

  it('priority has no effect on weekly progress', () => {
    const low = goal(
      [ex('a', 2, 1, 0, { priority: 0 })],
      [coll('x', { priority: 0 })],
    );
    const high = goal(
      [ex('a', 2, 1, 0, { priority: 5 })],
      [coll('x', { priority: 5 })],
    );
    expect(low).toEqual(high);
  });

  it('words the evening summary from collection goals', () => {
    const rows = weekGoals(
      [ex('a', 0, 1, 1)],
      [coll('hip-rot', { weekDays: ['2026-11-25'], practicedToday: true })],
    );
    expect(eveningSummary(rows).insight).toBe(
      'Hip Rotation — weekly goal reached.',
    );
    const all = weekGoals(
      [ex('a', 0, 1, 1)],
      fourteen.map((c) => ({
        ...c,
        weekDays: ['2026-11-25'],
        practicedToday: true,
      })),
    );
    expect(eveningSummary(all).insight).toBe('Weekly goals complete.');
  });

  it('never reports a collection as an extra exercise', () => {
    const rows = weekGoals(
      [ex('a', 0, 1, 1)],
      [coll('c', { weeklyTarget: 0, weekDays: ['d'], practicedToday: true })],
    );
    expect(eveningSummary(rows).insight).toBe('1 exercise completed today.');
  });
});

describe('collection kinds (All / Foundations / Custom)', () => {
  const foundation = {
    id: 'f',
    metadata: { foundation: { pack: 'foundations', key: 'k', version: '1.0' } },
  } as unknown as Collection;
  const custom = { id: 'c', metadata: {} } as unknown as Collection;
  const bare = { id: 'b' } as unknown as Collection;

  it('lists the three filters in order, All first', () => {
    expect(COLLECTION_KINDS.map((k) => k.label)).toEqual([
      'All',
      'Foundations',
      'Custom',
    ]);
  });

  it('classifies by the Foundation metadata tag', () => {
    expect(matchesKind(foundation, 'foundations')).toBe(true);
    expect(matchesKind(foundation, 'custom')).toBe(false);
    expect(matchesKind(custom, 'custom')).toBe(true);
    expect(matchesKind(custom, 'foundations')).toBe(false);
    expect(matchesKind(bare, 'custom')).toBe(true);
  });

  it('All keeps everything', () => {
    for (const c of [foundation, custom, bare])
      expect(matchesKind(c, 'all')).toBe(true);
  });
});
