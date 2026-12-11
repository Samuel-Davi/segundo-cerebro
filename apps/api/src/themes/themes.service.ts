import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CreateThemeInput, Theme, UpdateThemeInput } from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { toTheme } from './themes.mapper';
import { ThemesRepository } from './themes.repository';

@Injectable()
export class ThemesService {
  constructor(private readonly repository: ThemesRepository) {}

  /** Sorted here: the alpine Postgres has no pt-BR collation, so it would put "Á" after "Z". */
  async list(userId: string): Promise<Theme[]> {
    const rows = await this.repository.findAll(userId);
    return rows.map(toTheme).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  async create(userId: string, input: CreateThemeInput): Promise<Theme> {
    return toTheme(await this.repository.create(userId, input).catch(translate));
  }

  async update(userId: string, id: string, input: UpdateThemeInput): Promise<Theme> {
    return toTheme(await this.repository.update(userId, id, input).catch(translate));
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.repository.delete(userId, id);
    if (count === 0) throw AppError.notFound('Tema');
  }
}

/** Prisma constraint errors → domain errors. */
function translate(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw AppError.conflict('THEME_NAME_TAKEN', 'Você já tem um tema com esse nome.');
    }
    if (error.code === 'P2025') throw AppError.notFound('Tema');
  }
  throw error;
}
