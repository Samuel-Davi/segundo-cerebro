import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CreatePrintInput,
  CreateReferenceInput,
  PrintMimeType,
  UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnedThemes } from '../themes/owned-themes';
import type { ReferenceRow } from './references.mapper';

const include = {
  themes: { select: { theme: { select: { id: true, name: true, color: true } } } },
} satisfies Prisma.ReferenceInclude;

export interface PrintImage {
  mimeType: PrintMimeType;
  data: Buffer;
}

/** Every read and write is scoped by `userId`: another user's reference or theme does not exist. */
@Injectable()
export class ReferencesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string): Promise<ReferenceRow[]> {
    return this.prisma.reference.findMany({
      where: { userId },
      include,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  /** `image` makes it a print: both are stored together or not at all. */
  create(
    userId: string,
    input: CreateReferenceInput | (CreatePrintInput & { kind: 'PRINT' }),
    image?: PrintImage,
  ): Promise<ReferenceRow> {
    const { themeIds = [], ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      await assertOwnedThemes(tx, userId, themeIds);
      return tx.reference.create({
        data: {
          ...fields,
          userId,
          themes: { create: themeIds.map((themeId) => ({ themeId })) },
          ...(image && {
            image: { create: { mimeType: image.mimeType, data: new Uint8Array(image.data) } },
          }),
        },
        include,
      });
    });
  }

  findKind(userId: string, id: string) {
    return this.prisma.reference.findFirst({ where: { id, userId }, select: { kind: true } });
  }

  findImage(userId: string, id: string) {
    return this.prisma.referenceImage.findFirst({
      where: { referenceId: id, reference: { userId } },
      select: { mimeType: true, data: true },
    });
  }

  /** `themeIds` replaces the set; `null` when the reference is not the user's. */
  update(userId: string, id: string, input: UpdateReferenceInput): Promise<ReferenceRow | null> {
    const { themeIds, ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      if (!(await tx.reference.findFirst({ where: { id, userId }, select: { id: true } }))) {
        return null;
      }
      if (themeIds) {
        await assertOwnedThemes(tx, userId, themeIds);
        await tx.referenceTheme.deleteMany({ where: { referenceId: id } });
        await tx.referenceTheme.createMany({
          data: themeIds.map((themeId) => ({ referenceId: id, themeId })),
        });
      }
      return tx.reference.update({ where: { id }, data: fields, include });
    });
  }

  delete(userId: string, id: string) {
    return this.prisma.reference.deleteMany({ where: { id, userId } });
  }
}
