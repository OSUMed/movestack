import { NotFoundException } from '@nestjs/common';
import {
  createTestPrisma,
  createTestUser,
  deleteTestUser,
} from '../../test/support/test-prisma.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { WorkoutsService } from './workouts.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('WorkoutsService (ownership)', () => {
  let prisma: PrismaService;
  let exercises: ExercisesService;
  let service: WorkoutsService;
  let aliceId: string;
  let bobId: string;

  beforeAll(async () => {
    prisma = createTestPrisma();
    exercises = new ExercisesService(prisma);
    service = new WorkoutsService(prisma, exercises);
    aliceId = await createTestUser(prisma, 'alice-workouts@test.local');
    bobId = await createTestUser(prisma, 'bob-workouts@test.local');
  });

  afterAll(async () => {
    await deleteTestUser(prisma, 'alice-workouts@test.local');
    await deleteTestUser(prisma, 'bob-workouts@test.local');
    await prisma.$disconnect();
  });

  it('404s when user B requests, updates, or deletes a workout owned by user A', async () => {
    const workout = await service.create(aliceId, { name: 'Alice Workout' });

    await expect(service.get(bobId, workout.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update(bobId, workout.id, { name: 'Hijacked' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(bobId, workout.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("rejects adding user B's exercise into user A's workout", async () => {
    const workout = await service.create(aliceId, { name: 'Alice Workout 2' });
    const bobExercise = await exercises.create(bobId, {
      name: "Bob's Exercise",
      visibility: 'private',
      metadata: {},
    });

    await expect(
      service.addExercise(aliceId, workout.id, {
        exerciseId: bobExercise.id,
        position: 0,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('accepts sets/reps/duration/rest prescriptions and removal never deletes the exercise', async () => {
    const workout = await service.create(aliceId, { name: 'Alice Workout 3' });
    const exercise = await exercises.create(aliceId, {
      name: 'Prescribed Exercise',
      visibility: 'private',
      metadata: {},
    });

    const we = await service.addExercise(aliceId, workout.id, {
      exerciseId: exercise.id,
      position: 0,
      sets: 3,
      reps: 10,
      restSeconds: 60,
    });
    expect(we).toMatchObject({ sets: 3, reps: 10, restSeconds: 60 });

    await service.removeExercise(aliceId, workout.id, we.id);
    const afterRemoval = await service.get(aliceId, workout.id);
    expect(afterRemoval.exercises).toHaveLength(0);
    await expect(exercises.get(aliceId, exercise.id)).resolves.toMatchObject({
      name: 'Prescribed Exercise',
    });
  });
});
