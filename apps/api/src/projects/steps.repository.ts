import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  localToday,
  PROJECT_MAX_STEPS,
  type UpdateProjectStepInput,
} from '@segundo-cerebro/shared';
import { fromLocalDate } from '../learnings/learnings.mapper';
import { lockUser } from '../prisma/lock-user';
import { PrismaService } from '../prisma/prisma.service';

export type StepFailure = 'PROJECT_NOT_FOUND' | 'STEP_NOT_FOUND' | 'LIMIT' | 'CHANGED';

/**
 * Every write checks that the project is the user's, under the user's lock, and dates the
 * project's progress. A failed write changes nothing.
 */
@Injectable()
export class StepsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A step by its id alone, whatever the project, as long as it is the user's. */
  find(userId: string, stepId: string) {
    return this.prisma.projectStep.findFirst({
      where: { id: stepId, project: { userId } },
      select: { projectId: true, text: true, doneOn: true },
    });
  }

  /** New steps go to the end of the open ones. */
  create(userId: string, projectId: string, text: string, now: Date) {
    return this.write(userId, projectId, now, async (tx) => {
      if ((await tx.projectStep.count({ where: { projectId } })) >= PROJECT_MAX_STEPS) {
        return 'LIMIT';
      }
      const { _max } = await tx.projectStep.aggregate({
        where: { projectId, doneOn: null },
        _max: { position: true },
      });
      await tx.projectStep.create({
        data: { projectId, text, position: (_max.position ?? -1) + 1 },
      });
    });
  }

  /** Done keeps the day it was first done; reopened goes back to the top. */
  update(
    userId: string,
    projectId: string,
    stepId: string,
    { text, done }: UpdateProjectStepInput,
    now: Date,
  ) {
    return this.write(userId, projectId, now, async (tx) => {
      const step = await tx.projectStep.findFirst({ where: { id: stepId, projectId } });
      if (!step) return 'STEP_NOT_FOUND';
      const data: Prisma.ProjectStepUpdateInput = { text };
      if (done === true && !step.doneOn) {
        const { timezone } = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { timezone: true },
        });
        data.doneOn = fromLocalDate(localToday(timezone, now));
      }
      if (done === false && step.doneOn) {
        const { _min } = await tx.projectStep.aggregate({
          where: { projectId, doneOn: null },
          _min: { position: true },
        });
        data.doneOn = null;
        data.position = (_min.position ?? 1) - 1;
      }
      await tx.projectStep.update({ where: { id: stepId }, data });
    });
  }

  /** `stepIds` must be exactly the open steps. */
  reorder(userId: string, projectId: string, stepIds: string[], now: Date) {
    return this.write(userId, projectId, now, async (tx) => {
      const rows = await tx.projectStep.findMany({
        where: { projectId, doneOn: null },
        select: { id: true },
      });
      const open = new Set(rows.map((row) => row.id));
      if (open.size !== stepIds.length || !stepIds.every((id) => open.has(id))) {
        return 'CHANGED';
      }
      for (const [position, id] of stepIds.entries()) {
        await tx.projectStep.update({ where: { id }, data: { position } });
      }
    });
  }

  delete(userId: string, projectId: string, stepId: string, now: Date) {
    return this.write(userId, projectId, now, async (tx) => {
      const { count } = await tx.projectStep.deleteMany({ where: { id: stepId, projectId } });
      if (count === 0) return 'STEP_NOT_FOUND';
    });
  }

  /** `change` must return its failure before writing anything. */
  private write(
    userId: string,
    projectId: string,
    now: Date,
    change: (tx: Prisma.TransactionClient) => Promise<StepFailure | void>,
  ): Promise<StepFailure | void> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const owned = await tx.project.count({ where: { id: projectId, userId } });
      if (!owned) return 'PROJECT_NOT_FOUND';
      const failure = await change(tx);
      if (failure) return failure;
      // A project still to be classified has no progress to date.
      await tx.project.updateMany({
        where: { id: projectId, userId, stage: { not: null } },
        data: { progressAt: now },
      });
    });
  }
}
