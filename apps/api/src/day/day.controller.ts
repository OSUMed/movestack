import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { DayService } from './day.service.js';
import {
  dayQuerySchema,
  daySettingsSchema,
  dayTransitionSchema,
  extendDaySchema,
  startDaySchema,
} from './day.schemas.js';

/** The daily start/shutdown lifecycle. Every route returns the full current
 * DayState so clients can simply replace their cached copy. */
@Controller('day')
export class DayController {
  constructor(private readonly day: DayService) {}

  @Get()
  get(
    @CurrentUser() user: SupabaseUser,
    @Query({ schema: dayQuerySchema }) q: z.infer<typeof dayQuerySchema>,
  ) {
    return this.day.get(user.id, q.timezone);
  }

  @Post('start')
  start(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: startDaySchema }) d: z.infer<typeof startDaySchema>,
  ) {
    return this.day.start(user.id, d.timezone);
  }

  @Post('end')
  end(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: dayTransitionSchema })
    d: z.infer<typeof dayTransitionSchema>,
  ) {
    return this.day.end(user.id, d.timezone, d.behavioralDate);
  }

  @Post('reopen')
  reopen(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: dayTransitionSchema })
    d: z.infer<typeof dayTransitionSchema>,
  ) {
    return this.day.reopen(user.id, d.timezone, d.behavioralDate);
  }

  @Post('restart')
  restart(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: dayTransitionSchema })
    d: z.infer<typeof dayTransitionSchema>,
  ) {
    return this.day.restart(user.id, d.timezone, d.behavioralDate);
  }

  @Post('extend')
  extend(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: extendDaySchema }) d: z.infer<typeof extendDaySchema>,
  ) {
    return this.day.extend(user.id, d.timezone, d.behavioralDate, d.until);
  }

  @Patch('settings')
  updateSettings(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: daySettingsSchema }) d: z.infer<typeof daySettingsSchema>,
  ) {
    return this.day.updateSettings(user.id, d);
  }
}
