import { Module } from '@nestjs/common';
import { DayModule } from '../day/day.module.js';
import { PracticeModule } from '../practice/practice.module.js';
import { FoundationsController } from './foundations.controller.js';
import { FoundationsService } from './foundations.service.js';

@Module({
  imports: [DayModule, PracticeModule],
  controllers: [FoundationsController],
  providers: [FoundationsService],
  // Reusable by other modules (e.g. the planned MCP module).
  exports: [FoundationsService],
})
export class FoundationsModule {}
