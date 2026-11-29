import {
  FOUNDATION_COLLECTIONS,
  FOUNDATION_EXERCISES,
  FOUNDATION_WORKOUTS,
} from './foundations.data.js';
import {
  matchExercise,
  normalizeName,
  recommendWorkouts,
  weekStart,
  type CollectionCoverage,
} from './foundations.util.js';

describe('Foundations pack data', () => {
  const collectionKeys = new Set(FOUNDATION_COLLECTIONS.map((c) => c.key));
  const exerciseKeys = new Set(FOUNDATION_EXERCISES.map((e) => e.key));

  it('has the 14 collections and 16 workouts, with unique stable keys', () => {
    expect(FOUNDATION_COLLECTIONS).toHaveLength(14);
    expect(FOUNDATION_WORKOUTS).toHaveLength(16);
    expect(collectionKeys.size).toBe(14);
    expect(exerciseKeys.size).toBe(FOUNDATION_EXERCISES.length);
    expect(new Set(FOUNDATION_WORKOUTS.map((w) => w.key)).size).toBe(16);
  });

  it('only references keys that exist', () => {
    for (const e of FOUNDATION_EXERCISES)
      for (const c of e.collections) expect(collectionKeys).toContain(c);
    for (const w of FOUNDATION_WORKOUTS) {
      for (const c of w.collections) expect(collectionKeys).toContain(c);
      for (const item of w.exercises)
        expect(exerciseKeys).toContain(item.exercise);
    }
  });

  it('gives every collection exercises and a dedicated 3-5 exercise workout', () => {
    for (const c of FOUNDATION_COLLECTIONS) {
      expect(
        FOUNDATION_EXERCISES.some((e) => e.collections.includes(c.key)),
      ).toBe(true);
      const dedicated = FOUNDATION_WORKOUTS.filter(
        (w) => w.collections.length === 1 && w.collections[0] === c.key,
      );
      expect(dedicated).toHaveLength(1);
      expect(dedicated[0].exercises.length).toBeGreaterThanOrEqual(3);
      expect(dedicated[0].exercises.length).toBeLessThanOrEqual(5);
    }
  });

  it('never claims the same existing exercise for two pack exercises', () => {
    const aliases = FOUNDATION_EXERCISES.flatMap((e) =>
      (e.aliases ?? []).map(normalizeName),
    );
    expect(new Set(aliases).size).toBe(aliases.length);
  });

  it('keeps every workout exercise in a collection the workout covers', () => {
    const byKey = new Map(FOUNDATION_EXERCISES.map((e) => [e.key, e]));
    for (const w of FOUNDATION_WORKOUTS)
      for (const item of w.exercises)
        expect(
          byKey
            .get(item.exercise)!
            .collections.some((c) => w.collections.includes(c)),
        ).toBe(true);
  });
});

describe('exercise reconciliation', () => {
  const def = (key: string) => FOUNDATION_EXERCISES.find((e) => e.key === key)!;

  it('reuses what the pack installed before by its stable key', () => {
    expect(
      matchExercise(def('copenhagen_plank'), [
        { id: 'x', name: 'Renamed by me', foundationKey: 'copenhagen_plank' },
      ]),
    ).toEqual({ kind: 'key', id: 'x', name: 'Renamed by me' });
  });

  it('reuses a curated alias, preferring the first listed', () => {
    const library = [
      { id: 'a', name: 'Dead Bug' },
      { id: 'b', name: 'Deadbugs' },
    ];
    expect(matchExercise(def('dead_bug'), library)).toEqual({
      kind: 'alias',
      id: 'b',
      name: 'Deadbugs',
    });
  });

  it('matches the same name regardless of case and punctuation', () => {
    expect(
      matchExercise(def('side_plank'), [{ id: 's', name: 'side-planks' }]),
    ).toEqual({ kind: 'alias', id: 's', name: 'side-planks' });
  });

  it('flags near-misses instead of merging them', () => {
    const m = matchExercise(def('suitcase_carry'), [
      { id: 'f', name: 'Suitcase Carry with Kettlebell' },
    ]);
    expect(m.kind).toBe('ambiguous');
  });

  it("doesn't reuse an exercise another pack exercise already owns", () => {
    expect(
      matchExercise(def('side_plank'), [
        { id: 's', name: 'Side planks', foundationKey: 'something_else' },
      ]).kind,
    ).not.toBe('alias');
  });

  it('creates when nothing is close', () => {
    expect(
      matchExercise(def('toe_yoga'), [{ id: 'q', name: 'Back Squat' }]),
    ).toEqual({
      kind: 'none',
    });
  });
});

describe('weeks', () => {
  it('starts on Monday, matching date_trunc(week)', () => {
    expect(weekStart('2026-11-28')).toBe('2026-11-23'); // Saturday
    expect(weekStart('2026-11-23')).toBe('2026-11-23'); // Monday
    expect(weekStart('2026-11-29')).toBe('2026-11-23'); // Sunday
  });
});

describe('workout recommendations', () => {
  const cov = (
    key: string,
    over: Partial<CollectionCoverage> = {},
  ): CollectionCoverage => ({
    key,
    collectionId: key,
    name: key,
    priority: 5,
    weeklyTarget: 1,
    practiceDays: 0,
    covered: false,
    lastPracticed: '2026-11-20',
    scheduled: false,
    ...over,
  });
  const w = (id: string, keys: string[]) => ({
    workoutId: id,
    name: id,
    collectionKeys: keys,
    exerciseCount: 4,
  });
  const today = '2026-11-28';

  it('skips covered collections and suggests at most three', () => {
    const recs = recommendWorkouts({
      coverage: [
        cov('a', { covered: true, practiceDays: 1 }),
        cov('b'),
        cov('c'),
        cov('d'),
        cov('e'),
      ],
      workouts: [
        w('wa', ['a']),
        w('wb', ['b']),
        w('wc', ['c']),
        w('wd', ['d']),
        w('we', ['e']),
      ],
      scheduledWorkoutIds: new Set(),
      today,
    });
    expect(recs).toHaveLength(3);
    expect(recs.map((r) => r.workoutId)).not.toContain('wa');
  });

  it('prefers higher priority, then longer neglect', () => {
    const recs = recommendWorkouts({
      coverage: [
        cov('low', { priority: 4, lastPracticed: null }),
        cov('recent', { lastPracticed: '2026-11-27' }),
        cov('stale', { lastPracticed: '2026-11-01' }),
      ],
      workouts: [w('wl', ['low']), w('wr', ['recent']), w('ws', ['stale'])],
      scheduledWorkoutIds: new Set(),
      today,
      limit: 2,
    });
    expect(recs.map((r) => r.workoutId)).toEqual(['ws', 'wr']);
  });

  it('never re-suggests a workout already planned this week', () => {
    const recs = recommendWorkouts({
      coverage: [cov('b')],
      workouts: [w('wb', ['b'])],
      scheduledWorkoutIds: new Set(['wb']),
      today,
    });
    expect(recs).toEqual([]);
  });

  it('spreads picks across different neglected collections', () => {
    const recs = recommendWorkouts({
      coverage: [cov('b'), cov('c')],
      workouts: [w('wb1', ['b']), w('wb2', ['b']), w('wc', ['c'])],
      scheduledWorkoutIds: new Set(),
      today,
    });
    expect(recs.map((r) => r.workoutId)).toEqual(['wb1', 'wc']);
  });

  it('explains itself', () => {
    const [never] = recommendWorkouts({
      coverage: [
        cov('b', { name: 'Breathing & Bracing', lastPracticed: null }),
      ],
      workouts: [w('wb', ['b'])],
      scheduledWorkoutIds: new Set(),
      today,
    });
    expect(never.reason).toBe(
      'Breathing & Bracing - high-priority foundation awaiting practice',
    );
    const [stale] = recommendWorkouts({
      coverage: [cov('h', { name: 'Hip Adduction' })],
      workouts: [w('wh', ['h'])],
      scheduledWorkoutIds: new Set(),
      today,
    });
    expect(stale.reason).toBe('Hip Adduction not yet covered this week');
  });
});
