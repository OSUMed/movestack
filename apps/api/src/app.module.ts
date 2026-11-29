import { PracticeModule } from './practice/practice.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ExercisesModule } from './exercises/exercises.module.js';
import { CollectionsModule } from './collections/collections.module.js';
import { WorkoutsModule } from './workouts/workouts.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';
import { PlanModule } from './plan/plan.module.js';
import { DayModule } from './day/day.module.js';
import { McpModule } from './mcp/mcp.module.js';
import { FoundationsModule } from './foundations/foundations.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    // Global guard: every route requires a signed-in user unless marked
    // @Public() (see health.controller.ts). No session/MFA/magic-link
    // features configured - this app only verifies Supabase-issued tokens,
    // it never issues its own.
    AuthenticationModule.forRoot({}),
    AuthModule,
    PrismaModule,
    HealthModule,
    ExercisesModule,
    CollectionsModule,
    WorkoutsModule,
    PracticeModule,
    OnboardingModule,
    PlanModule,
    DayModule,
    FoundationsModule,
    McpModule,
  ],
})
export class AppModule {}
