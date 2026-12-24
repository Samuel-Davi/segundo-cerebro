import { Injectable } from '@nestjs/common';
import {
  PROJECT_MAX_STEPS,
  type CreateProjectStepInput,
  type ProjectDetail,
  type ProjectStepOrderInput,
  type UpdateProjectStepInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { Clock } from '../common/clock';
import { ProjectsService } from './projects.service';
import { StepsRepository, type StepFailure } from './steps.repository';

/** Every change answers with the project as it is now. */
@Injectable()
export class StepsService {
  constructor(
    private readonly repository: StepsRepository,
    private readonly projects: ProjectsService,
    private readonly clock: Clock,
  ) {}

  /** Null when the step does not exist or belongs to someone else. */
  find(
    userId: string,
    stepId: string,
  ): Promise<{ projectId: string; text: string; doneOn: Date | null } | null> {
    return this.repository.find(userId, stepId);
  }

  async create(userId: string, projectId: string, { text }: CreateProjectStepInput) {
    const write = this.repository.create(userId, projectId, text, this.clock.now());
    return this.answer(userId, projectId, await write);
  }

  async update(userId: string, projectId: string, stepId: string, input: UpdateProjectStepInput) {
    const write = this.repository.update(userId, projectId, stepId, input, this.clock.now());
    return this.answer(userId, projectId, await write);
  }

  async reorder(userId: string, projectId: string, { stepIds }: ProjectStepOrderInput) {
    const write = this.repository.reorder(userId, projectId, stepIds, this.clock.now());
    return this.answer(userId, projectId, await write);
  }

  async remove(userId: string, projectId: string, stepId: string) {
    const write = this.repository.delete(userId, projectId, stepId, this.clock.now());
    return this.answer(userId, projectId, await write);
  }

  private answer(
    userId: string,
    projectId: string,
    failure: StepFailure | void,
  ): Promise<ProjectDetail> {
    if (failure === 'PROJECT_NOT_FOUND') throw AppError.notFound('Projeto');
    if (failure === 'STEP_NOT_FOUND') throw AppError.notFound('Passo');
    if (failure === 'LIMIT') {
      throw AppError.conflict(
        'PROJECT_STEPS_LIMIT',
        `Este projeto já tem ${PROJECT_MAX_STEPS} passos. Apague alguns para continuar.`,
      );
    }
    if (failure === 'CHANGED') {
      throw AppError.conflict('STEPS_CHANGED', 'A lista de passos mudou. Confira e tente de novo.');
    }
    return this.projects.get(userId, projectId);
  }
}
