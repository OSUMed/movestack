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
import { PlanService } from './plan.service.js';
import {
  clearPlanSchema,
  copyPlanDaySchema,
  createPlanItemSchema,
  listPlanQuerySchema,
  movePlanItemSchema,
  reorderPlanDaySchema,
} from './plan.schemas.js';

const uuid = resourceIdSchema;

@Controller('plan')
export class PlanController {
  constructor(private readonly plan: PlanService) {}

  @Get()
  list(
    @CurrentUser() user: SupabaseUser,
    @Query({ schema: listPlanQuerySchema })
    query: z.infer<typeof listPlanQuerySchema>,
  ) {
    return this.plan.list(user.id, query.start, query.end);
  }

  @Post()
  create(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: createPlanItemSchema })
    dto: z.infer<typeof createPlanItemSchema>,
  ) {
    return this.plan.create(user.id, dto);
  }

  @Post('clear')
  @HttpCode(200)
  clear(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: clearPlanSchema }) dto: z.infer<typeof clearPlanSchema>,
  ) {
    return this.plan.clear(user.id, dto);
  }

  @Post('copy-day')
  @HttpCode(200)
  copyDay(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: copyPlanDaySchema }) dto: z.infer<typeof copyPlanDaySchema>,
  ) {
    return this.plan.copyDay(user.id, dto);
  }

  @Patch('today/:id')
  moveTodayItem(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: movePlanItemSchema })
    dto: z.infer<typeof movePlanItemSchema>,
  ) {
    return this.plan.moveTodayItem(user.id, id, dto);
  }

  // Declared before :id, mirroring exercises.controller.ts's bulk/update -
  // a literal path segment must not be swallowed by the :id param route.
  @Patch('reorder')
  @HttpCode(200)
  reorderDay(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: reorderPlanDaySchema })
    dto: z.infer<typeof reorderPlanDaySchema>,
  ) {
    return this.plan.reorderDay(user.id, dto);
  }

  @Patch(':id')
  move(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: movePlanItemSchema })
    dto: z.infer<typeof movePlanItemSchema>,
  ) {
    return this.plan.move(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: SupabaseUser,
    @Param('id', { schema: uuid }) id: string,
  ) {
    return this.plan.remove(user.id, id);
  }
}
