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
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { PracticeService } from './practice.service.js';
import {
  analyticsSchema,
  completeSchema,
  contextSchema,
  dateSchema,
  historicalSchema,
  reorderSchema,
  scheduleSchema,
} from './practice.schemas.js';
@Controller('practice')
export class PracticeController {
  constructor(private readonly service: PracticeService) {}
  @Get('week') week(
    @CurrentUser() u: SupabaseUser,
    @Query({ schema: contextSchema }) q: z.infer<typeof contextSchema>,
  ) {
    return this.service.week(u.id, q.date, q.timezone);
  }
  @Post('historical') historical(
    @CurrentUser() u: SupabaseUser,
    @Body({ schema: historicalSchema }) d: z.infer<typeof historicalSchema>,
  ) {
    return this.service.historical(u.id, d);
  }
  @Post('logs') complete(
    @CurrentUser() u: SupabaseUser,
    @Body({ schema: completeSchema }) d: z.infer<typeof completeSchema>,
  ) {
    return this.service.complete(u.id, d.exerciseIds, d.requestId);
  }
  @Delete('logs/:id') @HttpCode(204) undo(
    @CurrentUser() u: SupabaseUser,
    @Param('id', { schema: resourceIdSchema }) id: string,
  ) {
    return this.service.undo(u.id, id);
  }
  @Get('history/:id') history(
    @CurrentUser() u: SupabaseUser,
    @Param('id', { schema: resourceIdSchema }) id: string,
  ) {
    return this.service.history(u.id, id);
  }
  @Get('stats') stats(
    @CurrentUser() u: SupabaseUser,
    @Query({ schema: contextSchema }) q: z.infer<typeof contextSchema>,
  ) {
    return this.service.stats(u.id, q.date, q.timezone);
  }
  /** Each collection's goal attributes and this week's distinct practice
   * days - the shared collection progress for weekly goals and details. */
  @Get('collection-progress') collectionProgress(
    @CurrentUser() u: SupabaseUser,
    @Query({ schema: contextSchema }) q: z.infer<typeof contextSchema>,
  ) {
    return this.service.collectionProgress(u.id, q.date, q.timezone);
  }
  @Get('analytics') analytics(
    @CurrentUser() u: SupabaseUser,
    @Query({ schema: analyticsSchema }) q: z.infer<typeof analyticsSchema>,
  ) {
    return this.service.analytics(
      u.id,
      q.days as 7 | 14 | 28,
      q.date,
      q.timezone,
      q.includeArchived,
    );
  }
  @Get('today') today(
    @CurrentUser() u: SupabaseUser,
    @Query('date', { schema: dateSchema }) date: string,
  ) {
    return this.service.schedule(u.id, date);
  }
  @Post('today') add(
    @CurrentUser() u: SupabaseUser,
    @Body({ schema: scheduleSchema }) d: z.infer<typeof scheduleSchema>,
  ) {
    return this.service.add(u.id, d.date, d.exerciseIds);
  }
  @Patch('today') reorder(
    @CurrentUser() u: SupabaseUser,
    @Body({ schema: reorderSchema }) d: z.infer<typeof reorderSchema>,
  ) {
    return this.service.reorder(u.id, d.date, d.exerciseIds);
  }
  @Delete('today/:id') @HttpCode(204) remove(
    @CurrentUser() u: SupabaseUser,
    @Param('id', { schema: resourceIdSchema }) id: string,
  ) {
    return this.service.remove(u.id, id);
  }
}
