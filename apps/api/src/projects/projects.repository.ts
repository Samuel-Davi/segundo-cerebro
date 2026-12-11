import { Injectable } from '@nestjs/common';
import {
  normalizeName,
  type CreateProjectInput,
  type UpdateProjectInput,
} from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';

const withStatuses = { learnings: { select: { status: true } } } as const;

const withItems = {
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

  create(userId: string, input: CreateProjectInput) {
    return this.prisma.project.create({
      data: { ...input, userId, nameKey: normalizeName(input.name) },
      include: withStatuses,
    });
  }

  update(userId: string, id: string, input: UpdateProjectInput) {
    const nameKey = input.name === undefined ? undefined : normalizeName(input.name);
    return this.prisma.project.update({
      where: { id, userId },
      data: { ...input, nameKey },
      include: withStatuses,
    });
  }

  /** Links go with the project (onDelete: Cascade); the learnings stay. */
  delete(userId: string, id: string) {
    return this.prisma.project.deleteMany({ where: { id, userId } });
  }
}
