import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { FoundationsService } from './foundations.service.js';
import {
  foundationsOverviewQuerySchema,
  installFoundationsSchema,
} from './foundations.schemas.js';

@Controller('foundations')
export class FoundationsController {
  constructor(private readonly foundations: FoundationsService) {}

  @Get('status')
  status(@CurrentUser() user: SupabaseUser) {
    return this.foundations.status(user.id);
  }

  /** Optional, explicit install. `dryRun: true` reports without writing. */
  @Post('install')
  @HttpCode(200)
  install(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: installFoundationsSchema })
    body: z.infer<typeof installFoundationsSchema>,
  ) {
    return this.foundations.install(user.id, body);
  }

  @Get('overview')
  overview(
    @CurrentUser() user: SupabaseUser,
    @Query({ schema: foundationsOverviewQuerySchema })
    query: z.infer<typeof foundationsOverviewQuerySchema>,
  ) {
    return this.foundations.overview(user.id, query.timezone);
  }
}
