import { Module } from '@nestjs/common';
import { DayModule } from '../day/day.module.js';
import { PracticeController } from './practice.controller.js';
import { PracticeService } from './practice.service.js';
@Module({
  imports: [DayModule],
  controllers: [PracticeController],
  providers: [PracticeService],
  exports: [PracticeService],
})
export class PracticeModule {}
