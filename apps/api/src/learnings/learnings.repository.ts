import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CreateLearningInput,
  LearningFilters,
  LinkStatus,
  UpdateLearningInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { PrismaService } from '../prisma/prisma.service';
import type { LearningRow } from './learnings.mapper';

const include = {
  themes: { select: { theme: { select: { id: true, name: true, color: true } } } },
  projects: {
    select: { projectId: true, status: true, appliedAt: true, project: { select: { name: true } } },
  },
} satisfies Prisma.LearningInclude;

type Tx = Prisma.TransactionClient;

/**
 * Every read and write is scoped by `userId`: another user's learning, theme or project does
 * not exist, and naming one fails with 404 before anything is written.
 */
@Injectable()
export class LearningsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async timezone(userId: string): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timezone: true },
    });
    return user.timezone;
  }

  findAll(userId: string, filters: LearningFilters): Promise<LearningRow[]> {
    const and: Prisma.LearningWhereInput[] = [];
    if (filters.theme) and.push({ themes: { some: { themeId: filters.theme } } });
    if (filters.status === 'NONE') and.push({ projects: { none: {} } });
    if (filters.project || (filters.status && filters.status !== 'NONE')) {
      // With a project, the status filter applies to the link to that project.
      const status = filters.status === 'NONE' ? undefined : filters.status;
      and.push({ projects: { some: { projectId: filters.project, status } } });
    }
    return this.prisma.learning.findMany({
      where: { userId, AND: and },
      include,
      orderBy: { number: 'desc' },
    });
  }

  findOne(userId: string, id: string): Promise<LearningRow | null> {
    return this.prisma.learning.findFirst({ where: { id, userId }, include });
  }

  async stats(userId: string, week: { start: Date; end: Date }) {
    const [total, applied, thisWeek] = await Promise.all([
      this.prisma.learning.count({ where: { userId } }),
      this.prisma.learning.count({
        where: { userId, projects: { some: { status: 'APPLIED' } } },
      }),
      this.prisma.learning.count({
        where: { userId, createdAt: { gte: week.start, lt: week.end } },
      }),
    ]);
    return { total, applied, thisWeek };
  }

  /** The number comes from `User.learningSeq`, bumped in the same transaction: never reused. */
  create(userId: string, input: CreateLearningInput): Promise<LearningRow> {
    const { themeIds = [], projectIds = [], ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      await assertOwned(tx, userId, themeIds, projectIds);
      const { learningSeq } = await tx.user.update({
        where: { id: userId },
        data: { learningSeq: { increment: 1 } },
        select: { learningSeq: true },
      });
      return tx.learning.create({
        data: {
          ...fields,
          userId,
          number: learningSeq,
          themes: { create: themeIds.map((themeId) => ({ themeId })) },
          projects: { create: projectIds.map((projectId) => ({ projectId })) },
        },
        include,
      });
    });
  }

  /**
   * `themeIds` replaces the set. `projectIds` replaces the set too, but a project that stays
   * keeps its status and stamp; new ones come in as `PLANNED`.
   */
  update(userId: string, id: string, input: UpdateLearningInput): Promise<LearningRow | null> {
    const { themeIds, projectIds, ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      if (!(await tx.learning.findFirst({ where: { id, userId }, select: { id: true } }))) {
        return null;
      }
      await assertOwned(tx, userId, themeIds ?? [], projectIds ?? []);
      if (themeIds) {
        await tx.learningTheme.deleteMany({ where: { learningId: id } });
        await tx.learningTheme.createMany({
          data: themeIds.map((themeId) => ({ learningId: id, themeId })),
        });
      }
      if (projectIds) {
        await tx.learningProject.deleteMany({
          where: { learningId: id, projectId: { notIn: projectIds } },
        });
        await tx.learningProject.createMany({
          data: projectIds.map((projectId) => ({ learningId: id, projectId })),
          skipDuplicates: true,
        });
      }
      return tx.learning.update({ where: { id }, data: fields, include });
    });
  }

  delete(userId: string, id: string) {
    return this.prisma.learning.deleteMany({ where: { id, userId } });
  }

  /** Creates or changes the link; `null` when the learning is not the user's. */
  setLink(
    userId: string,
    id: string,
    projectId: string,
    status: LinkStatus,
    appliedAt: Date | null,
  ): Promise<LearningRow | null> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await tx.learning.findFirst({ where: { id, userId }, select: { id: true } }))) {
        return null;
      }
      await assertOwned(tx, userId, [], [projectId]);
      await tx.learningProject.upsert({
        where: { learningId_projectId: { learningId: id, projectId } },
        create: { learningId: id, projectId, status, appliedAt },
        update: { status, appliedAt },
      });
      return tx.learning.findUniqueOrThrow({ where: { id }, include });
    });
  }

  removeLink(userId: string, id: string, projectId: string): Promise<LearningRow | null> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await tx.learning.findFirst({ where: { id, userId }, select: { id: true } }))) {
        return null;
      }
      await assertOwned(tx, userId, [], [projectId]);
      await tx.learningProject.deleteMany({ where: { learningId: id, projectId } });
      return tx.learning.findUniqueOrThrow({ where: { id }, include });
    });
  }
}

/** 404 when any theme or project id is not one of the user's (ids are unique in the schema). */
async function assertOwned(
  tx: Tx,
  userId: string,
  themeIds: string[],
  projectIds: string[],
): Promise<void> {
  if (themeIds.length > 0) {
    const found = await tx.theme.count({ where: { userId, id: { in: themeIds } } });
    if (found !== themeIds.length) throw AppError.notFound('Tema');
  }
  if (projectIds.length > 0) {
    const found = await tx.project.count({ where: { userId, id: { in: projectIds } } });
    if (found !== projectIds.length) throw AppError.notFound('Projeto');
  }
}
