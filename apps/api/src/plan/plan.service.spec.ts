import { vi } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { PlanService } from './plan.service.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { CollectionsService } from '../collections/collections.service.js';
import { WorkoutsService } from '../workouts/workouts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

// Real queries against the local database (see test-prisma.ts) - exercises
// the ownership trigger and transaction locking, not a mock of them.
describe('PlanService', () => {
  let prisma: PrismaService;
  let exercises: ExercisesService;
  let collections: CollectionsService;
  let workouts: WorkoutsService;
  let plan: PlanService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    exercises = new ExercisesService(prisma);
    collections = new CollectionsService(prisma, exercises);
    workouts = new WorkoutsService(prisma, exercises);
    plan = new PlanService(prisma, exercises, collections, workouts);
    aliceId = await createTestUser(prisma, 'alice-plan@test.local');
    bobId = await createTestUser(prisma, 'bob-plan@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-plan@test.local');
    await deleteTestUser(prisma, 'bob-plan@test.local');
    await prisma.$disconnect();
  });

  it('creates a plan item and is idempotent on a repeated drop', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Idempotent Squat',
      visibility: 'private',
      metadata: {},
    });

    const first = await plan.create(aliceId, {
      date: '2026-02-02',
      targetType: 'exercise',
      targetId: exercise.id,
    });
    const second = await plan.create(aliceId, {
      date: '2026-02-02',
      targetType: 'exercise',
      targetId: exercise.id,
    });
    expect(second.id).toBe(first.id);

    const items = await plan.list(aliceId, '2026-02-02', '2026-02-02');
    expect(items.filter((i) => i.targetId === exercise.id)).toHaveLength(1);
  });

  it("404s when targeting another user's exercise", async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Alice Only',
      visibility: 'private',
      metadata: {},
    });

    await expect(
      plan.create(bobId, {
        date: '2026-02-03',
        targetType: 'exercise',
        targetId: exercise.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('the ownership trigger rejects a cross-user target even bypassing resolveTarget', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Trigger Check',
      visibility: 'private',
      metadata: {},
    });

    await expect(
      prisma.planItem.create({
        data: {
          ownerId: bobId,
          date: new Date('2026-02-04'),
          targetType: 'exercise',
          targetId: exercise.id,
          position: 0,
        },
      }),
    ).rejects.toThrow();
  });

  it('resolves a collection plan item with its current (live) exercises', async () => {
    const exerciseA = await exercises.create(aliceId, {
      name: 'Collection Member A',
      visibility: 'private',
      metadata: {},
    });
    const collection = await collections.create(aliceId, {
      name: 'Live Collection',
      visibility: 'private',
    });
    await collections.addExercise(aliceId, collection.id, {
      exerciseId: exerciseA.id,
      position: 0,
    });

    await plan.create(aliceId, {
      date: '2026-02-05',
      targetType: 'collection',
      targetId: collection.id,
    });

    const before = await plan.list(aliceId, '2026-02-05', '2026-02-05');
    const beforeItem = before.find((i) => i.targetId === collection.id);
    expect(beforeItem?.collection?.exercises).toHaveLength(1);

    const exerciseB = await exercises.create(aliceId, {
      name: 'Collection Member B',
      visibility: 'private',
      metadata: {},
    });
    await collections.addExercise(aliceId, collection.id, {
      exerciseId: exerciseB.id,
      position: 1,
    });

    const after = await plan.list(aliceId, '2026-02-05', '2026-02-05');
    const afterItem = after.find((i) => i.targetId === collection.id);
    expect(afterItem?.collection?.exercises).toHaveLength(2);
  });

  it('resolves a workout plan item with its exercises', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Workout Member',
      visibility: 'private',
      metadata: {},
    });
    const workout = await workouts.create(aliceId, { name: 'Leg Day' });
    await workouts.addExercise(aliceId, workout.id, {
      exerciseId: exercise.id,
      position: 0,
    });

    await plan.create(aliceId, {
      date: '2026-02-06',
      targetType: 'workout',
      targetId: workout.id,
    });

    const items = await plan.list(aliceId, '2026-02-06', '2026-02-06');
    const item = items.find((i) => i.targetId === workout.id);
    expect(item?.workout?.exercises).toHaveLength(1);
  });

  it('marks a plan item missing once its target exercise is deleted', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'About To Be Deleted',
      visibility: 'private',
      metadata: {},
    });
    await plan.create(aliceId, {
      date: '2026-02-07',
      targetType: 'exercise',
      targetId: exercise.id,
    });

    await exercises.remove(aliceId, exercise.id);

    const items = await plan.list(aliceId, '2026-02-07', '2026-02-07');
    const item = items.find((i) => i.targetId === exercise.id);
    expect(item?.missing).toBe(true);
  });

  it('moves a plan item to a different day, appended at the end', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Movable',
      visibility: 'private',
      metadata: {},
    });
    const item = await plan.create(aliceId, {
      date: '2026-02-10',
      targetType: 'exercise',
      targetId: exercise.id,
    });

    await plan.move(aliceId, item.id, { date: '2026-02-11' });

    const oldDay = await plan.list(aliceId, '2026-02-10', '2026-02-10');
    const newDay = await plan.list(aliceId, '2026-02-11', '2026-02-11');
    expect(oldDay.some((i) => i.id === item.id)).toBe(false);
    expect(newDay.some((i) => i.id === item.id)).toBe(true);
  });

  it("404s when moving or removing another user's plan item", async () => {
    const exercise = await exercises.create(aliceId, {
      name: "Alice's Movable",
      visibility: 'private',
      metadata: {},
    });
    const item = await plan.create(aliceId, {
      date: '2026-02-12',
      targetType: 'exercise',
      targetId: exercise.id,
    });

    await expect(
      plan.move(bobId, item.id, { date: '2026-02-13' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(plan.remove(bobId, item.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reorders a day and rejects a reorder against a stale id set', async () => {
    const date = '2026-02-20';
    const items = [];
    for (const name of ['Reorder A', 'Reorder B', 'Reorder C']) {
      const exercise = await exercises.create(aliceId, {
        name,
        visibility: 'private',
        metadata: {},
      });
      items.push(
        await plan.create(aliceId, {
          date,
          targetType: 'exercise',
          targetId: exercise.id,
        }),
      );
    }

    const reversedIds = items.map((i) => i.id).reverse();
    await plan.reorderDay(aliceId, { date, itemIds: reversedIds });

    const after = await plan.list(aliceId, date, date);
    expect(after.map((i) => i.id)).toEqual(reversedIds);

    await expect(
      plan.reorderDay(aliceId, { date, itemIds: [items[0].id] }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('removes a plan item', async () => {
    const exercise = await exercises.create(aliceId, {
      name: 'Removable',
      visibility: 'private',
      metadata: {},
    });
    const item = await plan.create(aliceId, {
      date: '2026-02-21',
      targetType: 'exercise',
      targetId: exercise.id,
    });

    await plan.remove(aliceId, item.id);

    const items = await plan.list(aliceId, '2026-02-21', '2026-02-21');
    expect(items.some((i) => i.id === item.id)).toBe(false);
  });

  it('clears only the selected owner’s assignments for one date', async () => {
    const date = '2026-05-01';
    const exercise = await exercises.create(aliceId, {
      name: 'Clear day fixture',
      visibility: 'private',
      metadata: {},
    });
    const otherExercise = await exercises.create(bobId, {
      name: 'Other owner fixture',
      visibility: 'private',
      metadata: {},
    });
    const target = { targetType: 'exercise' as const, targetId: exercise.id };
    await plan.create(aliceId, { date, ...target });
    const next = await plan.create(aliceId, { date: '2026-05-02', ...target });
    const other = await plan.create(bobId, {
      date,
      targetType: 'exercise',
      targetId: otherExercise.id,
    });

    expect(await plan.clear(aliceId, { scope: 'day', date })).toEqual({
      count: 1,
      date,
    });
    expect(await plan.clear(aliceId, { scope: 'day', date })).toEqual({
      count: 0,
      date,
    });
    expect(
      (await plan.list(aliceId, date, '2026-05-02')).map((row) => row.id),
    ).toEqual([next.id]);
    expect((await plan.list(bobId, date, date)).map((row) => row.id)).toEqual([
      other.id,
    ]);
  });

  it('clears from local tomorrow onward and preserves Today, practice logs and other owners', async () => {
    const today = '2046-01-31';
    const tomorrow = '2046-02-01';
    const past = '2046-01-30';
    const exercise = await exercises.create(aliceId, {
      name: 'Clear future fixture',
      visibility: 'private',
      metadata: {},
    });
    const otherExercise = await exercises.create(bobId, {
      name: 'Keep other account',
      visibility: 'private',
      metadata: {},
    });
    const target = { targetType: 'exercise' as const, targetId: exercise.id };
    await plan.create(aliceId, { date: past, ...target });
    await plan.create(aliceId, { date: today, ...target });
    await plan.create(aliceId, { date: tomorrow, ...target });
    await plan.create(aliceId, { date: '2047-09-01', ...target });
    const other = await plan.create(bobId, {
      date: tomorrow,
      targetType: 'exercise',
      targetId: otherExercise.id,
    });
    const todayItem = await prisma.todayItem.findFirstOrThrow({
      where: {
        ownerId: aliceId,
        exerciseId: exercise.id,
        scheduledFor: new Date(today),
      },
    });
    const log = await prisma.practiceLog.create({
      data: {
        ownerId: aliceId,
        exerciseId: exercise.id,
        behavioralDate: new Date(today),
      },
    });

    const clock = vi
      .spyOn(Date, 'now')
      .mockReturnValue(Date.parse('2046-02-01T07:30:00Z'));
    try {
      expect(
        await plan.clear(aliceId, {
          scope: 'future',
          timezone: 'America/Los_Angeles',
        }),
      ).toEqual({ count: 2, date: tomorrow });
    } finally {
      clock.mockRestore();
    }

    expect(
      (await plan.list(aliceId, past, '2047-09-01')).map((row) => row.date),
    ).toEqual([past, today]);
    expect(
      (await plan.list(bobId, tomorrow, tomorrow)).map((row) => row.id),
    ).toEqual([other.id]);
    expect(
      await prisma.todayItem.findUnique({ where: { id: todayItem.id } }),
    ).toBeTruthy();
    expect(
      await prisma.todayItem.count({
        where: {
          ownerId: aliceId,
          exerciseId: exercise.id,
          scheduledFor: { gte: new Date(tomorrow) },
        },
      }),
    ).toBe(0);
    expect(
      await prisma.practiceLog.findUnique({ where: { id: log.id } }),
    ).toBeTruthy();
  });

  it('appends copies in source order, skips duplicates and deleted targets, and leaves the source intact', async () => {
    const from = '2026-06-01';
    const to = '2026-06-02';
    const exercise = await exercises.create(aliceId, {
      name: 'Keep existing copy',
      visibility: 'private',
      metadata: {},
    });
    const missing = await exercises.create(aliceId, {
      name: 'Deleted copy fixture',
      visibility: 'private',
      metadata: {},
    });
    const group = await collections.create(aliceId, {
      name: 'Copy group',
      visibility: 'private',
    });
    const workout = await workouts.create(aliceId, { name: 'Copy workout' });

    for (const target of [
      { targetType: 'exercise' as const, targetId: exercise.id },
      { targetType: 'workout' as const, targetId: workout.id },
      { targetType: 'exercise' as const, targetId: missing.id },
      { targetType: 'collection' as const, targetId: group.id },
    ])
      await plan.create(aliceId, { date: from, ...target });

    const existing = await plan.create(aliceId, {
      date: to,
      targetType: 'exercise',
      targetId: exercise.id,
    });
    await exercises.remove(aliceId, missing.id);
    const source = await plan.list(aliceId, from, from);

    expect(await plan.copyDay(bobId, { from, to })).toEqual({ count: 0 });
    const copies = await Promise.all([
      plan.copyDay(aliceId, { from, to }),
      plan.copyDay(aliceId, { from, to }),
    ]);
    expect(copies.map(({ count }) => count).sort()).toEqual([0, 2]);
    expect(
      (await plan.list(aliceId, to, to)).map((row) => row.targetId),
    ).toEqual([exercise.id, workout.id, group.id]);
    expect((await plan.list(aliceId, to, to))[0].id).toBe(existing.id);
    expect(await plan.list(aliceId, from, from)).toEqual(source);
  });
});
