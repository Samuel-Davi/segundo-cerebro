import { Injectable } from '@nestjs/common';
import {
  normalizeThemeName,
  type CreateThemeInput,
  type UpdateThemeInput,
} from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Every read and write is scoped by `userId`: another user's theme does not exist. */
@Injectable()
export class ThemesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.theme.findMany({ where: { userId } });
  }

  create(userId: string, input: CreateThemeInput) {
    return this.prisma.theme.create({
      data: { ...input, userId, nameKey: normalizeThemeName(input.name) },
    });
  }

  update(userId: string, id: string, input: UpdateThemeInput) {
    const nameKey = input.name === undefined ? undefined : normalizeThemeName(input.name);
    return this.prisma.theme.update({ where: { id, userId }, data: { ...input, nameKey } });
  }

  delete(userId: string, id: string) {
    return this.prisma.theme.deleteMany({ where: { id, userId } });
  }
}
