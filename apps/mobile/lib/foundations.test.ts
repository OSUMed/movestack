import { describe, expect, it } from 'vitest';
import { eveningSummary } from './eveningSummary';
import { weeklyGoal, type WeekExercise } from './weekReflection';
import {
  coverageLine,
  foundationWeekGoals,
  foundationCollectionsOf,
  foundationNames,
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
import type { Collection } from './types';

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

describe('Foundation targets in weekly progress', () => {
  const collections = Array.from({ length: 14 }, (_, i) => ({
    id: `c${i}`,
    name:
      i === 0 ? 'Foot & Ankle' : i === 1 ? 'Hip Rotation' : `Foundation ${i}`,
    metadata: {
      foundation: {
        pack: 'foundations',
        key: `k${i}`,
        version: '1.0',
        weeklyTarget: 1,
      },
    },
  })) as unknown as Collection[];
  // Two exercises in Foot & Ankle (c0), one in Hip Rotation (c1), one in each other.
  const member = (id: string, ...cs: string[]) => ({
    id,
    collectionExercises: cs.map((c) => ({ collection: { id: c } })),
  });
  const library = [
    member('foot1', 'c0'),
    member('foot2', 'c0'),
    member('hip1', 'c1'),
    ...collections.slice(2).map((c) => member(`m-${c.id}`, c.id)),
  ];
  const done = (exerciseId: string, days: string[], today: boolean) => ({
    exerciseId,
    weekDays: days,
    todayLogs: today ? [{}] : [],
  });
  const goalFor = (stats: ReturnType<typeof done>[]) =>
    weeklyGoal(foundationWeekGoals(collections, library, stats))!;

  it('starts the week at 0 of 14', () => {
    expect(goalFor([])).toEqual({ total: 14, before: 0, after: 0 });
  });

  it('counts a collection once a day, whichever exercises were used', () => {
    expect(goalFor([done('foot1', ['2026-11-25'], true)])).toEqual({
      total: 14,
      before: 0,
      after: 1,
    });
    // A second exercise in the same collection, same day: still 1.
    expect(
      goalFor([
        done('foot1', ['2026-11-25'], true),
        done('foot2', ['2026-11-25'], true),
      ]).after,
    ).toBe(1);
    // A different collection: 2.
    expect(
      goalFor([
        done('foot1', ['2026-11-25'], true),
        done('foot2', ['2026-11-25'], true),
        done('hip1', ['2026-11-25'], true),
      ]).after,
    ).toBe(2);
  });

  it('keeps a target met on an earlier day from counting as today', () => {
    expect(
      goalFor([done('foot1', ['2026-11-24', '2026-11-25'], true)]),
    ).toEqual({
      total: 14,
      before: 1,
      after: 1,
    });
  });

  it('reaches 14 of 14 when every collection has been practiced', () => {
    const all = library.map((e) => done(e.id, ['2026-11-25'], true));
    expect(goalFor(all)).toEqual({ total: 14, before: 0, after: 14 });
  });

  it('does nothing for people without Foundations', () => {
    expect(
      foundationWeekGoals([], library, [done('foot1', ['d'], true)]),
    ).toEqual([]);
    expect(foundationWeekGoals(undefined, undefined, [])).toEqual([]);
  });

  it('keeps individual targets as independent goals (individual-only and mixed)', () => {
    const exercise: WeekExercise = {
      id: 'foot1',
      name: 'Calf raises',
      targetPerWeek: 3,
      weekCount: 1,
      todayLogs: [{}],
    };
    // Individual only: unchanged.
    expect(weeklyGoal([exercise])).toEqual({ total: 3, before: 0, after: 1 });
    // Mixed: the same practice advances both goals; the denominators add.
    const mixed = [
      exercise,
      ...foundationWeekGoals(collections, library, [
        done('foot1', ['2026-11-25'], true),
      ]),
    ];
    expect(weeklyGoal(mixed)).toEqual({ total: 17, before: 0, after: 2 });
  });

  it('words the evening summary from collection goals', () => {
    const rows = foundationWeekGoals(collections, library, [
      done('hip1', ['2026-11-25'], true),
    ]);
    const s = eveningSummary(rows);
    expect(s.insight).toBe('Hip Rotation — weekly goal reached.');
    expect(s.milestone).toBe(true);
    const everything = foundationWeekGoals(
      collections,
      library,
      library.map((e) => done(e.id, ['2026-11-25'], true)),
    );
    expect(eveningSummary(everything).insight).toBe('Weekly goals complete.');
  });

  it('never reports a collection as an extra exercise', () => {
    const rows: WeekExercise[] = [
      { id: 'a', name: 'A', targetPerWeek: 0, weekCount: 1, todayLogs: [{}] },
      {
        id: 'foundation:k',
        name: 'Foot',
        collection: true,
        targetPerWeek: 0,
        weekCount: 1,
        todayLogs: [true],
      },
    ];
    expect(eveningSummary(rows).insight).toBe('1 exercise completed today.');
  });
});
