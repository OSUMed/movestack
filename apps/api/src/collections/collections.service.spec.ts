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
});
