import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { WorkoutsService } from './workouts.service.js';
import {
  addWorkoutExerciseSchema,
  createWorkoutSchema,
  updateWorkoutExerciseSchema,
  updateWorkoutSchema,
} from './workouts.schemas.js';

const uuid = resourceIdSchema;

@Controller('workouts')
export class WorkoutsController {
  constructor(private readonly workouts: WorkoutsService) {}

  @Get()
  list(@CurrentUser() user: SupabaseUser) {
    return this.workouts.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.workouts.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: createWorkoutSchema })
    dto: z.infer<typeof createWorkoutSchema>,
  ) {
    return this.workouts.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: updateWorkoutSchema })
    dto: z.infer<typeof updateWorkoutSchema>,
  ) {
    return this.workouts.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.workouts.remove(user.id, id);
  }

  @Post(':id/exercises')
  addExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: addWorkoutExerciseSchema })
    dto: z.infer<typeof addWorkoutExerciseSchema>,
  ) {
    return this.workouts.addExercise(user.id, id, dto);
  }

  @Patch(':id/exercises/:workoutExerciseId')
  updateExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Param('workoutExerciseId', { schema: uuid }) workoutExerciseId: string,
    @Body({ schema: updateWorkoutExerciseSchema })
    dto: z.infer<typeof updateWorkoutExerciseSchema>,
  ) {
    return this.workouts.updateExercise(user.id, id, workoutExerciseId, dto);
  }

  @Delete(':id/exercises/:workoutExerciseId')
  @HttpCode(204)
  removeExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Param('workoutExerciseId', { schema: uuid }) workoutExerciseId: string,
  ) {
    return this.workouts.removeExercise(user.id, id, workoutExerciseId);
  }
}
