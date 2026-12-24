import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller';
import { ProjectsRepository } from './projects.repository';
import { ProjectsService } from './projects.service';
import { StepsController } from './steps.controller';
import { StepsRepository } from './steps.repository';
import { StepsService } from './steps.service';

@Module({
  controllers: [ProjectsController, StepsController],
  providers: [ProjectsRepository, ProjectsService, StepsRepository, StepsService],
  exports: [ProjectsRepository, ProjectsService, StepsService],
})
export class ProjectsModule {}
