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
import { CollectionsService } from './collections.service.js';
import {
  addCollectionExerciseSchema,
  createCollectionSchema,
  reorderCollectionExerciseSchema,
  updateCollectionSchema,
} from './collections.schemas.js';

const uuid = resourceIdSchema;

@Controller('collections')
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  list(@CurrentUser() user: SupabaseUser) {
    return this.collections.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.collections.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: createCollectionSchema })
    dto: z.infer<typeof createCollectionSchema>,
  ) {
    return this.collections.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: updateCollectionSchema })
    dto: z.infer<typeof updateCollectionSchema>,
  ) {
    return this.collections.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.collections.remove(user.id, id);
  }

  @Post(':id/exercises')
  addExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: addCollectionExerciseSchema })
    dto: z.infer<typeof addCollectionExerciseSchema>,
  ) {
    return this.collections.addExercise(user.id, id, dto);
  }

  @Patch(':id/exercises/:exerciseId')
  reorderExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Param('exerciseId', { schema: uuid }) exerciseId: string,
    @Body({ schema: reorderCollectionExerciseSchema })
    dto: z.infer<typeof reorderCollectionExerciseSchema>,
  ) {
    return this.collections.reorderExercise(user.id, id, exerciseId, dto);
  }

  @Delete(':id/exercises/:exerciseId')
  @HttpCode(204)
  removeExercise(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Param('exerciseId', { schema: uuid }) exerciseId: string,
  ) {
    return this.collections.removeExercise(user.id, id, exerciseId);
  }
}
