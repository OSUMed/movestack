import { Module } from '@nestjs/common';
import { CollectionsModule } from '../collections/collections.module.js';
import { ExercisesModule } from '../exercises/exercises.module.js';
import { WorkoutsModule } from '../workouts/workouts.module.js';
import { FoundationsModule } from '../foundations/foundations.module.js';
import { McpAnalytics } from './mcp.analytics.js';
import { DayModule } from '../day/day.module.js';
import { PlanModule } from '../plan/plan.module.js';
import { PracticeModule } from '../practice/practice.module.js';
import { McpPlanning } from './mcp.planning.js';
import { McpController } from './mcp.controller.js';
import { McpGuard } from './mcp.guard.js';
import { McpTools } from './mcp.tools.js';

@Module({
  imports: [
    ExercisesModule,
    CollectionsModule,
    WorkoutsModule,
    DayModule,
    PlanModule,
    PracticeModule,
    FoundationsModule,
  ],
  controllers: [McpController],
  providers: [McpGuard, McpTools, McpPlanning, McpAnalytics],
})
export class McpModule {}
