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
});
