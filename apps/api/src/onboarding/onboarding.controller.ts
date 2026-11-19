import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { SupabaseUser } from '../auth/supabase-user.interface.js';
import { OnboardingService } from './onboarding.service.js';
import { updateOnboardingVisibilitySchema } from './onboarding.schemas.js';

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Get('status')
  status(@CurrentUser() user: SupabaseUser) {
    return this.onboarding.getStatus(user.id);
  }

  @Get('starter-guide')
  starterGuide() {
    return this.onboarding.getStarterGuide();
  }

  @Post('skip')
  @HttpCode(200)
  skip(@CurrentUser() user: SupabaseUser) {
    return this.onboarding.skip(user.id);
  }

  @Post('starter-library')
  @HttpCode(200)
  importStarterLibrary(@CurrentUser() user: SupabaseUser) {
    return this.onboarding.importStarterLibrary(user.id);
  }

  @Patch('visibility')
  setVisibility(
    @CurrentUser() user: SupabaseUser,
    @Body({ schema: updateOnboardingVisibilitySchema })
    dto: z.infer<typeof updateOnboardingVisibilitySchema>,
  ) {
    return this.onboarding.setVisible(user.id, dto.visible);
  }
}
