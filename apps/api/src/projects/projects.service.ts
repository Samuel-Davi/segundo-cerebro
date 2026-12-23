import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CreateProjectInput,
  Project,
  ProjectDetail,
  ProjectOrderInput,
  UpdateProjectInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { Clock } from '../common/clock';
import { toProject, toProjectDetail } from './projects.mapper';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(
    private readonly repository: ProjectsRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Pinned first, then the person's order; projects never arranged go last, by name.
   * Sorted here: the alpine Postgres has no pt-BR collation.
   */
  async list(userId: string): Promise<Project[]> {
    const rows = await this.repository.findAll(userId);
    const place = (row: { position: number | null }) => row.position ?? Number.MAX_SAFE_INTEGER;
    return rows
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          place(a) - place(b) ||
          a.name.localeCompare(b.name, 'pt-BR'),
      )
      .map(toProject);
  }

  async get(userId: string, id: string): Promise<ProjectDetail> {
    const row = await this.repository.findOne(userId, id);
    if (!row) throw AppError.notFound('Projeto');
    return toProjectDetail(row);
  }

  async create(userId: string, input: CreateProjectInput): Promise<Project> {
    const row = await this.repository.create(userId, input, this.clock.now()).catch(translate);
    return toProject(row);
  }

  async update(userId: string, id: string, input: UpdateProjectInput): Promise<Project> {
    const now = this.clock.now();
    return toProject(await this.repository.update(userId, id, input, now).catch(translate));
  }

  async reorder(userId: string, { projectIds }: ProjectOrderInput): Promise<Project[]> {
    if (!(await this.repository.reorder(userId, projectIds))) {
      throw AppError.conflict(
        'PROJECTS_CHANGED',
        'A lista de projetos mudou. Confira e tente de novo.',
      );
    }
    return this.list(userId);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.repository.delete(userId, id);
    if (count === 0) throw AppError.notFound('Projeto');
  }
}

/** Prisma constraint errors → domain errors. */
function translate(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw AppError.conflict('PROJECT_NAME_TAKEN', 'Você já tem um projeto com esse nome.');
    }
    if (error.code === 'P2025') throw AppError.notFound('Projeto');
  }
  throw error;
}
