import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { ExercisesService } from './exercises.service.js';
import {
  addExerciseMediaSchema,
  bulkUpdateExercisesSchema,
  createExerciseSchema,
  listExercisesQuerySchema,
  updateExerciseSchema,
} from './exercises.schemas.js';

const uuid = resourceIdSchema;

@Controller('exercises')
export class ExercisesController {
  constructor(private readonly exercises: ExercisesService) {}

  @Get()
  list(
    @CurrentUser() user: SupabaseUser,
    @Query({ schema: listExercisesQuerySchema })
    query: z.infer<typeof listExercisesQuerySchema>,
  ) {
    return this.exercises.list(user.id, query);
  }

  @Get(':id')
  get(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.exercises.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: createExerciseSchema })
    dto: z.infer<typeof createExerciseSchema>,
  ) {
    return this.exercises.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: updateExerciseSchema })
    dto: z.infer<typeof updateExerciseSchema>,
  ) {
    return this.exercises.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.exercises.remove(user.id, id);
  }

  @Get(':id/media')
  listMedia(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.exercises.listMedia(user.id, id);
  }

  @Post(':id/media')
  addMedia(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: addExerciseMediaSchema })
    dto: z.infer<typeof addExerciseMediaSchema>,
  ) {
    return this.exercises.addMedia(user.id, id, dto);
  }

  @Delete(':id/media/:mediaId')
  @HttpCode(204)
  removeMedia(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Param('mediaId', { schema: uuid }) mediaId: string,
  ) {
    return this.exercises.removeMedia(user.id, id, mediaId);
  }

  @Patch('bulk/update')
  bulkUpdate(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: bulkUpdateExercisesSchema })
    dto: z.infer<typeof bulkUpdateExercisesSchema>,
  ) {
    return this.exercises.bulkUpdate(user.id, dto);
  }
}
