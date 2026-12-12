import { Injectable } from '@nestjs/common';
import {
  PORTFOLIO_MAX_PROJECTS,
  type Portfolio,
  type PortfolioOrderInput,
  type SetPortfolioProjectInput,
  type UpdatePortfolioInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { toLocalDate } from '../learnings/learnings.mapper';
import { PortfolioRepository } from './portfolio.repository';

const EMPTY_PROFILE = {
  displayName: null,
  headline: null,
  about: null,
  email: null,
  linkedinUrl: null,
  githubUrl: null,
  resumeUrl: null,
};

@Injectable()
export class PortfolioService {
  constructor(private readonly repository: PortfolioRepository) {}

  async get(userId: string): Promise<Portfolio> {
    const [profile, rows] = await Promise.all([
      this.repository.findProfile(userId),
      this.repository.findProjects(userId),
    ]);
    return {
      ...(profile ?? EMPTY_PROFILE),
      projects: rows.map(({ projectId, project, learnings, ...row }) => ({
        projectId,
        ...project,
        problem: row.problem,
        contribution: row.contribution,
        result: row.result,
        technologies: row.technologies,
        learnings: learnings
          .flatMap(({ link }) =>
            link.appliedAt ? [{ ...link.learning, appliedAt: toLocalDate(link.appliedAt) }] : [],
          )
          .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt) || a.id.localeCompare(b.id)),
      })),
    };
  }

  async update(userId: string, input: UpdatePortfolioInput): Promise<Portfolio> {
    await this.repository.saveProfile(userId, input);
    return this.get(userId);
  }

  async setProject(
    userId: string,
    projectId: string,
    input: SetPortfolioProjectInput,
  ): Promise<Portfolio> {
    const outcome = await this.repository.saveProject(
      userId,
      projectId,
      input,
      PORTFOLIO_MAX_PROJECTS,
    );
    if (outcome === 'not-found') throw AppError.notFound('Projeto');
    if (outcome === 'not-applied') {
      throw new AppError(
        'LEARNING_NOT_APPLIED',
        'Só dá para mostrar aprendizados já aplicados neste projeto.',
      );
    }
    if (outcome === 'full') {
      throw AppError.conflict(
        'PORTFOLIO_FULL',
        `O portfólio já tem ${PORTFOLIO_MAX_PROJECTS} projetos. Tire um para pôr outro.`,
      );
    }
    return this.get(userId);
  }

  async removeProject(userId: string, projectId: string): Promise<void> {
    const { count } = await this.repository.removeProject(userId, projectId);
    if (count === 0) throw AppError.notFound('Projeto');
  }

  async reorder(userId: string, { projectIds }: PortfolioOrderInput): Promise<Portfolio> {
    if (!(await this.repository.reorder(userId, projectIds))) {
      throw AppError.conflict(
        'PORTFOLIO_CHANGED',
        'A lista de projetos mudou. Atualize a página e tente de novo.',
      );
    }
    return this.get(userId);
  }
}
