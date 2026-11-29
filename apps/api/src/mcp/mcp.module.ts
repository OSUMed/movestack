import { Module } from '@nestjs/common';
import { CollectionsModule } from '../collections/collections.module.js';
import { ExercisesModule } from '../exercises/exercises.module.js';
import { WorkoutsModule } from '../workouts/workouts.module.js';
import { McpController } from './mcp.controller.js';
import { McpGuard } from './mcp.guard.js';
import { McpTools } from './mcp.tools.js';

@Module({
  imports: [ExercisesModule, CollectionsModule, WorkoutsModule],
  controllers: [McpController],
  providers: [McpGuard, McpTools],
})
export class McpModule {}
