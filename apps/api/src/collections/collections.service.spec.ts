import { NotFoundException } from '@nestjs/common';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { CollectionsService } from './collections.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('CollectionsService (ownership)', () => {
  let prisma: PrismaService;
  let exercises: ExercisesService;
  let service: CollectionsService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    exercises = new ExercisesService(prisma);
    service = new CollectionsService(prisma, exercises);
    aliceId = await createTestUser(prisma, 'alice-collections@test.local');
    bobId = await createTestUser(prisma, 'bob-collections@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-collections@test.local');
    await deleteTestUser(prisma, 'bob-collections@test.local');
    await prisma.$disconnect();
  });

  it('404s when user B requests, updates, or deletes a collection owned by user A', async () => {
    const collection = await service.create(aliceId, {
      name: 'Alice Collection',
      visibility: 'private',
    });

    await expect(service.get(bobId, collection.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update(bobId, collection.id, { name: 'Hijacked' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(bobId, collection.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("rejects linking user B's exercise into user A's collection", async () => {
    const collection = await service.create(aliceId, {
      name: 'Alice Collection 2',
      visibility: 'private',
    });
    const bobExercise = await exercises.create(bobId, {
      name: "Bob's Exercise",
      visibility: 'private',
      metadata: {},
    });

    await expect(
      service.addExercise(aliceId, collection.id, {
        exerciseId: bobExercise.id,
        position: 0,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows linking an exercise the same owner controls', async () => {
    const collection = await service.create(aliceId, {
      name: 'Alice Collection 3',
      visibility: 'private',
    });
    const exercise = await exercises.create(aliceId, {
      name: 'Alice Exercise',
      visibility: 'private',
      metadata: {},
    });

    await service.addExercise(aliceId, collection.id, {
      exerciseId: exercise.id,
      position: 0,
    });
    const withExercises = await service.get(aliceId, collection.id);
    expect(withExercises.exercises).toHaveLength(1);
  });

  it('removing an exercise from a collection never deletes the exercise itself', async () => {
    const collection = await service.create(aliceId, {
      name: 'Alice Collection 4',
      visibility: 'private',
    });
    const exercise = await exercises.create(aliceId, {
      name: 'Stays In Library',
      visibility: 'private',
      metadata: {},
    });
    await service.addExercise(aliceId, collection.id, {
      exerciseId: exercise.id,
      position: 0,
    });

    await service.removeExercise(aliceId, collection.id, exercise.id);

    const afterRemoval = await service.get(aliceId, collection.id);
    expect(afterRemoval.exercises).toHaveLength(0);
    await expect(exercises.get(aliceId, exercise.id)).resolves.toMatchObject({
      name: 'Stays In Library',
    });
  });
  it('sleep never cascades: sleeping or deleting a collection leaves its exercises as they are', async () => {
    const a = await service.create(aliceId, {
      name: 'Sleep A',
      visibility: 'private',
      weeklyTarget: 2,
      priority: 4,
    });
    const b = await service.create(aliceId, {
      name: 'Sleep B',
      visibility: 'private',
    });
    expect(a.weeklyTarget).toBe(2);
    expect(a.priority).toBe(4);
    // Ordinary collections default to no goal.
    expect(b.weeklyTarget).toBe(0);
    const shared = await prisma.exercise.create({
      data: { ownerId: aliceId, name: 'Shared', priority: 4, targetPerWeek: 3 },
    });
    const independent = await prisma.exercise.create({
      data: {
        ownerId: aliceId,
        name: 'Independent',
        archivedAt: new Date('2020-01-01'),
      },
    });
    for (const c of [a, b])
      await service.addExercise(aliceId, c.id, {
        exerciseId: shared.id,
        position: 0,
      });
    await service.addExercise(aliceId, a.id, {
      exerciseId: independent.id,
      position: 1,
    });
    const log = await prisma.practiceLog.create({
      data: { ownerId: aliceId, exerciseId: shared.id },
    });
    const planned = await prisma.planItem.create({
      data: {
        ownerId: aliceId,
        date: new Date('2026-02-02'),
        targetType: 'collection',
        targetId: a.id,
        position: 0,
      },
    });
    const plannedExercise = await prisma.planItem.create({
      data: {
        ownerId: aliceId,
        date: new Date('2026-02-02'),
        targetType: 'exercise',
        targetId: shared.id,
        position: 1,
      },
    });

    // Sleeping both collections keeps the collection's own settings and
    // never touches the exercise.
    const slept = await service.update(aliceId, a.id, { sleeping: true });
    await service.update(aliceId, b.id, { sleeping: true });
    expect(slept).toMatchObject({
      sleeping: true,
      weeklyTarget: 2,
      priority: 4,
    });
    const after = await prisma.exercise.findUniqueOrThrow({
      where: { id: shared.id },
    });
    expect(after.archivedAt).toBeNull();
    expect(after.priority).toBe(4);
    expect(after.targetPerWeek).toBe(3);
    const woke = await service.update(aliceId, a.id, { sleeping: false });
    expect(woke).toMatchObject({
      sleeping: false,
      weeklyTarget: 2,
      priority: 4,
    });

    // Deleting a collection removes it, its memberships and its plan items,
    // and nothing else.
    await service.remove(aliceId, a.id);
    expect(
      await prisma.exercise.count({
        where: { id: { in: [shared.id, independent.id] } },
      }),
    ).toBe(2);
    expect(
      (
        await prisma.exercise.findUniqueOrThrow({
          where: { id: independent.id },
        })
      ).archivedAt?.toISOString(),
    ).toBe('2020-01-01T00:00:00.000Z');
    expect(
      await prisma.practiceLog.findUnique({ where: { id: log.id } }),
    ).not.toBeNull();
    expect(
      await prisma.planItem.findUnique({ where: { id: planned.id } }),
    ).toBeNull();
    expect(
      await prisma.planItem.findUnique({ where: { id: plannedExercise.id } }),
    ).not.toBeNull();
    expect(
      await prisma.collectionExercise.count({
        where: { collectionId: b.id, exerciseId: shared.id },
      }),
    ).toBe(1);
    await expect(
      service.update(bobId, b.id, { sleeping: true }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
