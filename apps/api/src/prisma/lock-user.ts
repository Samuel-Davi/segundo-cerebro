import type { Prisma } from '@prisma/client';

/** Holds the user's row until the transaction ends: one change to their ordered sets at a time. */
export async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
}
