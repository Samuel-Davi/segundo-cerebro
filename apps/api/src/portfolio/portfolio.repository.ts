import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { SetPortfolioProjectInput, UpdatePortfolioInput } from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

/** Every read and write is scoped by `userId`: another user's project does not exist. */
@Injectable()
export class PortfolioRepository {
  constructor(private readonly prisma: PrismaService) {}

  findProfile(userId: string) {
    return this.prisma.portfolio.findUnique({ where: { userId }, omit: { userId: true } });
  }

  findProjects(userId: string) {
    return this.prisma.portfolioProject.findMany({
      where: { project: { userId } },
      orderBy: { position: 'asc' },
      include: {
        project: { select: { name: true, description: true, url: true } },
        learnings: {
          // An undone stamp takes the learning off the page.
          where: { link: { status: 'APPLIED' } },
          select: {
            link: {
              select: { appliedAt: true, learning: { select: { id: true, idea: true } } },
            },
          },
        },
      },
    });
  }

  saveProfile(userId: string, input: UpdatePortfolioInput) {
    return this.prisma.portfolio.upsert({
      where: { userId },
      create: { ...input, userId },
      update: input,
    });
  }

  /** Adds the project at the end, or replaces its story where it is. */
  saveProject(
    userId: string,
    projectId: string,
    { learningIds, ...story }: SetPortfolioProjectInput,
    limit: number,
  ): Promise<'ok' | 'not-found' | 'not-applied' | 'full'> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const project = await tx.project.findFirst({ where: { id: projectId, userId } });
      if (!project) return 'not-found';
      const applied = await tx.learningProject.count({
        where: { projectId, learningId: { in: learningIds }, status: 'APPLIED' },
      });
      if (applied !== learningIds.length) return 'not-applied';

      const others = await tx.portfolioProject.findMany({
        where: { project: { userId }, projectId: { not: projectId } },
        select: { position: true },
      });
      const current = await tx.portfolioProject.findUnique({ where: { projectId } });
      if (!current && others.length >= limit) return 'full';
      const position = Math.max(-1, ...others.map((other) => other.position)) + 1;
      await tx.portfolioProject.upsert({
        where: { projectId },
        create: { ...story, projectId, position },
        update: story,
      });
      await tx.portfolioLearning.deleteMany({ where: { projectId } });
      await tx.portfolioLearning.createMany({
        data: learningIds.map((learningId) => ({ learningId, projectId })),
      });
      return 'ok';
    });
  }

  removeProject(userId: string, projectId: string) {
    return this.prisma.portfolioProject.deleteMany({ where: { projectId, project: { userId } } });
  }

  /** False when `projectIds` is not exactly the chosen set (it changed in another tab). */
  reorder(userId: string, projectIds: string[]): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const rows = await tx.portfolioProject.findMany({
        where: { project: { userId } },
        select: { projectId: true },
      });
      const chosen = new Set(rows.map((row) => row.projectId));
      if (chosen.size !== projectIds.length || !projectIds.every((id) => chosen.has(id))) {
        return false;
      }
      for (const [position, projectId] of projectIds.entries()) {
        await tx.portfolioProject.update({ where: { projectId }, data: { position } });
      }
      return true;
    });
  }
}

/** One change to the chosen set at a time, so the limit and the order hold. */
async function lockUser(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
}
