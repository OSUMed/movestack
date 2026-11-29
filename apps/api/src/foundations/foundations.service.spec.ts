import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import type { DayService } from '../day/day.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  FOUNDATION_COLLECTIONS,
  FOUNDATION_EXERCISES,
  FOUNDATION_WORKOUTS,
} from './foundations.data.js';
import { FoundationsService } from './foundations.service.js';
import { PracticeService } from '../practice/practice.service.js';

// Real queries against the local database (see test-prisma.ts): the install
// transaction, ownership triggers and the coverage SQL, not mocks of them.
describe('FoundationsService', () => {
  let prisma: PrismaService;
  let service: FoundationsService;
  const today = '2026-11-25'; // Wednesday; week starts Monday 2026-11-23
  const day = {
    get: () => Promise.resolve({ behavioralDate: today, timezone: 'UTC' }),
  } as unknown as DayService;
  const emails = [
    'fresh-fdn@test.local',
    'lib-fdn@test.local',
    'cov-fdn@test.local',
    'edit-fdn@test.local',
    'unified-fdn@test.local',
  ];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    prisma = createTestPrisma();
    service = new FoundationsService(
      prisma,
      day,
      new PracticeService(prisma, day),
    );
    for (const email of emails)
      ids[email] = await createTestUser(prisma, email);
  });

  afterAll(async () => {
    for (const email of emails) await deleteTestUser(prisma, email);
    await prisma.$disconnect();
  });

  const counts = async (ownerId: string) => ({
    exercises: await prisma.exercise.count({ where: { ownerId } }),
    collections: await prisma.collection.count({ where: { ownerId } }),
    workouts: await prisma.workout.count({ where: { ownerId } }),
    memberships: await prisma.collectionExercise.count({
      where: { collection: { ownerId } },
    }),
  });

  it('dry run reports the full install and writes nothing', async () => {
    const owner = ids['fresh-fdn@test.local'];
    const report = await service.install(owner, {
      dryRun: true,
      resolutions: {},
    });
    expect(report.dryRun).toBe(true);
    expect(report.summary.createCollections).toBe(14);
    expect(report.summary.createWorkouts).toBe(16);
    expect(report.summary.createExercises).toBe(FOUNDATION_EXERCISES.length);
    expect(await counts(owner)).toEqual({
      exercises: 0,
      collections: 0,
      workouts: 0,
      memberships: 0,
    });
    expect((await service.status(owner)).installed).toBe(false);
  });

  it('installs 14 collections and 16 workouts, then a rerun changes nothing', async () => {
    const owner = ids['fresh-fdn@test.local'];
    await service.install(owner, { dryRun: false, resolutions: {} });
    const after = await counts(owner);
    expect(after.collections).toBe(14);
    expect(after.workouts).toBe(16);
    expect(after.exercises).toBe(FOUNDATION_EXERCISES.length);
    expect(after.memberships).toBe(
      FOUNDATION_EXERCISES.reduce((n, e) => n + e.collections.length, 0),
    );

    const workout = await prisma.workout.findFirstOrThrow({
      where: { ownerId: owner, name: FOUNDATION_WORKOUTS[0].name },
      include: { exercises: true },
    });
    expect(workout.exercises).toHaveLength(
      FOUNDATION_WORKOUTS[0].exercises.length,
    );

    const rerun = await service.install(owner, {
      dryRun: false,
      resolutions: {},
    });
    expect(rerun.summary).toEqual({
      reuseExercises: 0,
      createExercises: 0,
      flaggedExercises: 0,
      createCollections: 0,
      createWorkouts: 0,
      addMemberships: 0,
    });
    expect(await counts(owner)).toEqual(after);
    expect(await service.status(owner)).toMatchObject({
      installed: true,
      installedVersion: '1.0',
      collectionCount: 14,
    });
  });

  it('keeps user edits: renames, removed members and edited workouts survive a rerun', async () => {
    const owner = ids['fresh-fdn@test.local'];
    const collection = await prisma.collection.findFirstOrThrow({
      where: { ownerId: owner, name: FOUNDATION_COLLECTIONS[0].name },
      include: { exercises: true },
    });
    await prisma.collection.update({
      where: { id: collection.id },
      data: { name: 'My renamed foundation' },
    });
    const removed = collection.exercises[0];
    await prisma.collectionExercise.delete({
      where: {
        collectionId_exerciseId: {
          collectionId: collection.id,
          exerciseId: removed.exerciseId,
        },
      },
    });
    const workout = await prisma.workout.findFirstOrThrow({
      where: { ownerId: owner, name: FOUNDATION_WORKOUTS[0].name },
    });
    await prisma.workoutExercise.deleteMany({
      where: { workoutId: workout.id },
    });

    await service.install(owner, { dryRun: false, resolutions: {} });

    const again = await prisma.collection.findUniqueOrThrow({
      where: { id: collection.id },
      include: { exercises: true },
    });
    expect(again.name).toBe('My renamed foundation');
    expect(again.exercises.map((e) => e.exerciseId)).not.toContain(
      removed.exerciseId,
    );
    expect(
      await prisma.workoutExercise.count({ where: { workoutId: workout.id } }),
    ).toBe(0);
    expect(await prisma.collection.count({ where: { ownerId: owner } })).toBe(
      14,
    );
  });

  it('reuses existing exercises with their history, and flags near-misses instead of merging', async () => {
    const owner = ids['lib-fdn@test.local'];
    const deadbugs = await prisma.exercise.create({
      data: {
        ownerId: owner,
        name: 'Deadbugs',
        notes: 'my own cues',
        metadata: { mine: true },
      },
    });
    await prisma.practiceLog.create({
      data: { ownerId: owner, exerciseId: deadbugs.id },
    });
    const mine = await prisma.collection.create({
      data: { ownerId: owner, name: 'Core' },
    });
    await prisma.collectionExercise.create({
      data: { collectionId: mine.id, exerciseId: deadbugs.id, position: 0 },
    });
    const nearMiss = await prisma.exercise.create({
      data: { ownerId: owner, name: 'Suitcase Carry with Kettlebell' },
    });

    const dry = await service.install(owner, { dryRun: true, resolutions: {} });
    expect(dry.exercises.find((e) => e.key === 'dead_bug')).toMatchObject({
      action: 'reuse',
      exerciseId: deadbugs.id,
    });
    const flagged = dry.exercises.find((e) => e.key === 'suitcase_carry')!;
    expect(flagged.action).toBe('create');
    expect(flagged.flagged?.map((f) => f.id)).toContain(nearMiss.id);

    await service.install(owner, { dryRun: false, resolutions: {} });

    const reused = await prisma.exercise.findUniqueOrThrow({
      where: { id: deadbugs.id },
    });
    expect(reused.name).toBe('Deadbugs');
    expect(reused.notes).toBe('my own cues');
    expect(reused.metadata).toEqual({ mine: true, foundationKey: 'dead_bug' });
    expect(
      await prisma.practiceLog.count({ where: { exerciseId: deadbugs.id } }),
    ).toBe(1);
    expect(
      await prisma.collectionExercise.count({
        where: { collectionId: mine.id },
      }),
    ).toBe(1);
    // Not merged: the near-miss is untouched and a separate exercise exists.
    expect(
      (await prisma.exercise.findUniqueOrThrow({ where: { id: nearMiss.id } }))
        .metadata,
    ).toEqual({});
    expect(
      await prisma.exercise.count({
        where: {
          ownerId: owner,
          metadata: { path: ['foundationKey'], equals: 'suitcase_carry' },
        },
      }),
    ).toBe(1);
  });

  it('counts completed logs this week as coverage and skips scheduled workouts', async () => {
    const owner = ids['cov-fdn@test.local'];
    expect((await service.overview(owner)).installed).toBe(false);
    await service.install(owner, { dryRun: false, resolutions: {} });

    const byKey = async (key: string) =>
      prisma.exercise.findFirstOrThrow({
        where: {
          ownerId: owner,
          metadata: { path: ['foundationKey'], equals: key },
        },
      });
    const collectionKey = FOUNDATION_COLLECTIONS[0].key;
    const member = FOUNDATION_EXERCISES.find((e) =>
      e.collections.includes(collectionKey),
    )!;
    const ex = await byKey(member.key);
    // This week counts; last week only sets lastPracticed.
    await prisma.practiceLog.createMany({
      data: [
        {
          ownerId: owner,
          exerciseId: ex.id,
          behavioralDate: new Date('2026-11-24'),
        },
        {
          ownerId: owner,
          exerciseId: ex.id,
          behavioralDate: new Date('2026-11-16'),
        },
      ],
    });
    // Planned-but-not-done never counts as coverage.
    const other = FOUNDATION_COLLECTIONS[1];
    const otherCollection = await prisma.collection.findFirstOrThrow({
      where: { ownerId: owner, name: other.name },
    });
    await prisma.planItem.create({
      data: {
        ownerId: owner,
        date: new Date('2026-11-26'),
        targetType: 'collection',
        targetId: otherCollection.id,
        position: 0,
      },
    });
    const dedicated = FOUNDATION_WORKOUTS.find(
      (w) =>
        w.collections.length === 1 &&
        w.collections[0] === FOUNDATION_COLLECTIONS[2].key,
    )!;
    const plannedWorkout = await prisma.workout.findFirstOrThrow({
      where: { ownerId: owner, name: dedicated.name },
    });
    await prisma.planItem.create({
      data: {
        ownerId: owner,
        date: new Date('2026-11-23'),
        targetType: 'workout',
        targetId: plannedWorkout.id,
        position: 0,
      },
    });

    const overview = await service.overview(owner);
    expect(overview).toMatchObject({
      installed: true,
      weekStart: '2026-11-23',
      total: 14,
    });
    const first = overview.collections.find((c) => c.key === collectionKey)!;
    expect(first).toMatchObject({
      covered: true,
      practiceDays: 1,
      lastPracticed: '2026-11-24',
    });
    const second = overview.collections.find((c) => c.key === other.key)!;
    expect(second).toMatchObject({ covered: false, scheduled: true });
    // The member exercise may belong to several collections; each is covered.
    expect(overview.covered).toBe(
      overview.collections.filter((c) => c.practiceDays > 0).length,
    );
    expect(overview.covered).toBeGreaterThanOrEqual(1);

    expect(overview.recommendations.length).toBeGreaterThan(0);
    expect(overview.recommendations.length).toBeLessThanOrEqual(3);
    expect(overview.recommendations.map((r) => r.workoutId)).not.toContain(
      plannedWorkout.id,
    );
    for (const r of overview.recommendations) expect(r.reason).toBeTruthy();
  });
  it("follows a workout's current exercises, not the pack's original intent", async () => {
    const owner = ids['edit-fdn@test.local'];
    await service.install(owner, { dryRun: false, resolutions: {} });
    const x = FOUNDATION_COLLECTIONS[0].key;
    const y = FOUNDATION_EXERCISES.find(
      (e) => e.collections.length === 1 && e.collections[0] !== x,
    )!;
    const dedicated = FOUNDATION_WORKOUTS.find(
      (w) => w.collections.length === 1 && w.collections[0] === x,
    )!;
    const workout = await prisma.workout.findFirstOrThrow({
      where: { ownerId: owner, name: dedicated.name },
    });
    const yExercise = await prisma.exercise.findFirstOrThrow({
      where: {
        ownerId: owner,
        metadata: { path: ['foundationKey'], equals: y.key },
      },
    });
    // The user rebuilds the workout around a different foundation.
    await prisma.workoutExercise.deleteMany({
      where: { workoutId: workout.id },
    });
    await prisma.workoutExercise.create({
      data: { workoutId: workout.id, exerciseId: yExercise.id, position: 0 },
    });
    await prisma.planItem.create({
      data: {
        ownerId: owner,
        date: new Date('2026-11-27'),
        targetType: 'workout',
        targetId: workout.id,
        position: 0,
      },
    });

    const overview = await service.overview(owner);
    const byKey = new Map(overview.collections.map((c) => [c.key, c]));
    expect(byKey.get(y.collections[0])!.scheduled).toBe(true);
    expect(byKey.get(x)!.scheduled).toBe(false);
    for (const r of overview.recommendations)
      expect(r.exerciseIds.length).toBe(r.exerciseCount);
  });
  it('uses the shared collection columns, never recreates a deleted collection, and counts only active goals', async () => {
    const owner = ids['unified-fdn@test.local'];
    await service.install(owner, { dryRun: false, resolutions: {} });
    const collections = await prisma.collection.findMany({
      where: { ownerId: owner },
    });
    expect(collections).toHaveLength(14);
    // Curated defaults live in the same columns as every collection.
    expect(collections.every((c) => c.weeklyTarget === 1)).toBe(true);
    const def = FOUNDATION_COLLECTIONS[0];
    const first = collections.find((c) => c.name === def.name)!;
    expect(first.priority).toBe(def.priority);
    expect(
      (first.metadata as { foundation: Record<string, unknown> }).foundation,
    ).not.toHaveProperty('weeklyTarget');

    // Deleting one on purpose: a rerun reports it removed and leaves it gone.
    const deleted = collections[1];
    await prisma.collection.delete({ where: { id: deleted.id } });
    const dry = await service.install(owner, { dryRun: true, resolutions: {} });
    expect(dry.summary.createCollections).toBe(0);
    expect(dry.collections.filter((c) => c.action === 'removed')).toHaveLength(
      1,
    );
    await service.install(owner, { dryRun: false, resolutions: {} });
    expect(await prisma.collection.count({ where: { ownerId: owner } })).toBe(
      13,
    );

    // Sleeping one and setting another to target 0 drops them from the total;
    // their own settings are kept.
    const [sleepy, zero] = collections.filter((c) => c.id !== deleted.id);
    await prisma.collection.update({
      where: { id: sleepy.id },
      data: { sleeping: true },
    });
    await prisma.collection.update({
      where: { id: zero.id },
      data: { weeklyTarget: 0 },
    });
    const overview = await service.overview(owner);
    expect(overview.total).toBe(11);
    const s = overview.collections.find((c) => c.collectionId === sleepy.id)!;
    expect(s).toMatchObject({
      sleeping: true,
      active: false,
      covered: false,
      weeklyTarget: 1,
    });
    expect(
      overview.recommendations.flatMap((r) => r.collectionKeys),
    ).not.toContain(s.key);
  });
});
