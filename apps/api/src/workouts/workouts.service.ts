import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { assertFound } from '../common/assert-found.js';
import type {
  AddWorkoutExerciseDto,
  CreateWorkoutDto,
  UpdateWorkoutDto,
  UpdateWorkoutExerciseDto,
} from './workouts.schemas.js';

@Injectable()
export class WorkoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exercises: ExercisesService,
  ) {}

  list(ownerId: string) {
    return this.prisma.workout.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { exercises: true } } },
    });
  }

  async get(ownerId: string, id: string) {
    const workout = await this.prisma.workout.findFirst({
      where: { id, ownerId },
      include: {
        exercises: {
          orderBy: { position: 'asc' },
          include: { exercise: true },
        },
      },
    });
    return assertFound(workout, 'Workout not found');
  }

  create(ownerId: string, dto: CreateWorkoutDto) {
    return this.prisma.workout.create({ data: { ...dto, ownerId } });
  }

  async update(ownerId: string, id: string, dto: UpdateWorkoutDto) {
    const { count } = await this.prisma.workout.updateMany({
      where: { id, ownerId },
      data: dto,
    });
    assertFound(count > 0 ? true : null, 'Workout not found');
    return this.prisma.workout.findFirst({ where: { id, ownerId } });
  }

  async remove(ownerId: string, id: string) {
    const { count } = await this.prisma.workout.deleteMany({
      where: { id, ownerId },
    });
    assertFound(count > 0 ? true : null, 'Workout not found');
  }

  /**
   * Adds an exercise prescription to a workout. Both resources are looked
   * up scoped to `ownerId` first - the workout_exercises ownership trigger
   * is the backstop, not the first line of defense (see docs/schema.md).
   */
  async addExercise(
    ownerId: string,
    workoutId: string,
    dto: AddWorkoutExerciseDto,
  ) {
    await this.get(ownerId, workoutId);
    await this.exercises.get(ownerId, dto.exerciseId);

    return this.prisma.workoutExercise.create({ data: { workoutId, ...dto } });
  }

  async updateExercise(
    ownerId: string,
    workoutId: string,
    workoutExerciseId: string,
    dto: UpdateWorkoutExerciseDto,
  ) {
    await this.get(ownerId, workoutId);
    const { count } = await this.prisma.workoutExercise.updateMany({
      where: { id: workoutExerciseId, workoutId },
      data: dto,
    });
    assertFound(count > 0 ? true : null, 'Exercise is not in this workout');
  }

  /** Removes the prescription only. The exercise itself stays in the library. */
  async removeExercise(
    ownerId: string,
    workoutId: string,
    workoutExerciseId: string,
  ) {
    await this.get(ownerId, workoutId);
    const { count } = await this.prisma.workoutExercise.deleteMany({
      where: { id: workoutExerciseId, workoutId },
    });
    assertFound(count > 0 ? true : null, 'Exercise is not in this workout');
  }
}
