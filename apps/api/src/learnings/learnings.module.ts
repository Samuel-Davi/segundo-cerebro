import { Module } from '@nestjs/common';
import { LearningsController } from './learnings.controller';
import { LearningsRepository } from './learnings.repository';
import { LearningsService } from './learnings.service';

@Module({
  controllers: [LearningsController],
  providers: [LearningsRepository, LearningsService],
})
export class LearningsModule {}
