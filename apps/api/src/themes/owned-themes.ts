import type { Prisma } from '@prisma/client';
import { AppError } from '../common/app-error';

/** 404 when any id is not one of the user's themes (ids are unique in the schemas). */
export async function assertOwnedThemes(
  tx: Prisma.TransactionClient,
  userId: string,
  themeIds: string[],
): Promise<void> {
  if (themeIds.length === 0) return;
  const found = await tx.theme.count({ where: { userId, id: { in: themeIds } } });
  if (found !== themeIds.length) throw AppError.notFound('Tema');
}
