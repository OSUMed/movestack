import { Module } from '@nestjs/common';
import { ExercisesModule } from '../exercises/exercises.module.js';
import { CollectionsModule } from '../collections/collections.module.js';
import { WorkoutsModule } from '../workouts/workouts.module.js';
import { PlanController } from './plan.controller.js';
import { PlanService } from './plan.service.js';

@Module({
  imports: [ExercisesModule, CollectionsModule, WorkoutsModule],
  controllers: [PlanController],
  providers: [PlanService],
  exports: [PlanService],
})
export class PlanModule {}
