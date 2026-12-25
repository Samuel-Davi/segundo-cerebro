import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { lockUser } from '../prisma/lock-user';
import { PrismaService } from '../prisma/prisma.service';

/** Every read and write is scoped by `userId`: another user's item does not exist. */
@Injectable()
export class OpportunitiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs `work` in a transaction that holds the user's row, with their time zone. */
  locked<T>(
    userId: string,
    work: (tx: Prisma.TransactionClient, timeZone: string) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const { timezone } = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { timezone: true },
      });
      return work(tx, timezone);
    });
  }

  findAll(userId: string) {
    return this.prisma.opportunity.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  findOne(userId: string, id: string, tx: Prisma.TransactionClient = this.prisma) {
    return tx.opportunity.findFirst({ where: { id, userId } });
  }

  /** Those with one of the ids, and those added by hand with one of the links, oldest first. */
  findImportable(
    tx: Prisma.TransactionClient,
    userId: string,
    externalIds: string[],
    urls: string[],
  ) {
    return tx.opportunity.findMany({
      where: {
        userId,
        OR: [{ externalId: { in: externalIds } }, { externalId: null, url: { in: urls } }],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  create(tx: Prisma.TransactionClient, data: Prisma.OpportunityUncheckedCreateInput) {
    return tx.opportunity.create({ data });
  }

  createMany(tx: Prisma.TransactionClient, data: Prisma.OpportunityCreateManyInput[]) {
    return tx.opportunity.createMany({ data });
  }

  update(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    data: Prisma.OpportunityUpdateInput,
  ) {
    return tx.opportunity.update({ where: { id, userId }, data });
  }

  delete(tx: Prisma.TransactionClient, userId: string, id: string) {
    return tx.opportunity.delete({ where: { id, userId } });
  }
}
