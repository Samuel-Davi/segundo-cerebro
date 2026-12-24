import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  normalizeName,
  type CreateProjectInput,
  type UpdateProjectInput,
} from '@segundo-cerebro/shared';
import { fromLocalDate, toLocalDate } from '../learnings/learnings.mapper';
import { lockUser } from '../prisma/lock-user';
import { PrismaService } from '../prisma/prisma.service';

const stepsInOrder = {
  select: { id: true, text: true, doneOn: true, createdAt: true },
  orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
} satisfies Prisma.Project$stepsArgs;

const withStatuses = {
  learnings: { select: { status: true } },
  steps: stepsInOrder,
} satisfies Prisma.ProjectInclude;

const withItems = {
  steps: stepsInOrder,
  learnings: {
    select: {
      status: true,
      appliedAt: true,
      createdAt: true,
      learning: {
        select: { id: true, number: true, idea: true, sourceKind: true, sourceTitle: true },
      },
    },
  },
} as const;

/** `undefined` leaves the column alone, `null` clears it. */
const dateColumn = (date: string | null | undefined) => date && fromLocalDate(date);

/** Every read and write is scoped by `userId`: another user's project does not exist. */
@Injectable()
export class ProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.project.findMany({ where: { userId }, include: withStatuses });
  }

  findOne(userId: string, id: string) {
    return this.prisma.project.findFirst({ where: { id, userId }, include: withItems });
  }

  create(userId: string, input: CreateProjectInput, now: Date) {
    return this.prisma.project.create({
      data: {
        ...input,
        dueOn: dateColumn(input.dueOn),
        progressAt: input.stage ? now : null,
        userId,
        nameKey: normalizeName(input.name),
      },
      include: withStatuses,
    });
  }

  /**
   * Stamps `progressAt` only when stage, goal, due date or importance really change, and forgets
   * the last push when the url does: it belonged to the old repository.
   */
  update(userId: string, id: string, input: UpdateProjectInput, now: Date) {
    const nameKey = input.name === undefined ? undefined : normalizeName(input.name);
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const current = await tx.project.findUniqueOrThrow({ where: { id, userId } });
      const differs = <T>(next: T | undefined, value: T) => next !== undefined && next !== value;
      const changed =
        differs(input.stage, current.stage) ||
        differs(input.goal, current.goal) ||
        differs(input.dueOn, current.dueOn && toLocalDate(current.dueOn)) ||
        differs(input.important, current.important);
      // A project still to be classified has no progress to date.
      const classified = Boolean(input.stage ?? current.stage);
      return tx.project.update({
        where: { id, userId },
        data: {
          ...input,
          dueOn: dateColumn(input.dueOn),
          progressAt: changed && classified ? now : undefined,
          pushedAt: differs(input.url, current.url) ? null : undefined,
          nameKey,
        },
        include: withStatuses,
      });
    });
  }

  /** Writes nothing when the url is no longer the one that was read. */
  recordPush(userId: string, id: string, url: string, pushedAt: Date) {
    return this.prisma.project.updateMany({ where: { id, userId, url }, data: { pushedAt } });
  }

  /** False when the list is not exactly the user's projects (one was created or deleted meanwhile). */
  reorder(userId: string, projectIds: string[]): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const rows = await tx.project.findMany({ where: { userId }, select: { id: true } });
      const owned = new Set(rows.map((row) => row.id));
      if (owned.size !== projectIds.length || !projectIds.every((id) => owned.has(id))) {
        return false;
      }
      for (const [position, id] of projectIds.entries()) {
        await tx.project.updateMany({ where: { id, userId }, data: { position } });
      }
      return true;
    });
  }

  /** Links go with the project (onDelete: Cascade); the learnings stay. */
  delete(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      return tx.project.deleteMany({ where: { id, userId } });
    });
  }
}
