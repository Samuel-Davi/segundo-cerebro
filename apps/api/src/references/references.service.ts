import { Injectable } from '@nestjs/common';
import type {
  CreatePrintInput,
  CreateReferenceInput,
  Reference,
  UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { toReference } from './references.mapper';
import { printTypeOf } from './print-image';
import { ReferencesRepository } from './references.repository';

@Injectable()
export class ReferencesService {
  constructor(private readonly repository: ReferencesRepository) {}

  async list(userId: string): Promise<Reference[]> {
    return (await this.repository.findAll(userId)).map(toReference);
  }

  async create(userId: string, input: CreateReferenceInput): Promise<Reference> {
    return toReference(await this.repository.create(userId, input));
  }

  async createPrint(
    userId: string,
    input: CreatePrintInput,
    data: Buffer | undefined,
  ): Promise<Reference> {
    const mimeType = data && printTypeOf(data);
    if (!mimeType) {
      throw new AppError('INVALID_IMAGE', 'Escolha uma imagem PNG, JPEG ou WebP.');
    }
    return toReference(
      await this.repository.create(userId, { ...input, kind: 'PRINT' }, { mimeType, data }),
    );
  }

  async image(userId: string, id: string) {
    const image = await this.repository.findImage(userId, id);
    if (!image) throw AppError.notFound('Imagem');
    return image;
  }

  async update(userId: string, id: string, input: UpdateReferenceInput): Promise<Reference> {
    const current = await this.repository.findKind(userId, id);
    if (!current) throw AppError.notFound('Referência');
    if (current.kind === 'PRINT' && input.kind) {
      throw new AppError('INVALID_KIND', 'Um print não muda de tipo.');
    }
    if (current.kind !== 'PRINT' && input.url === null) {
      throw new AppError('URL_REQUIRED', 'Informe o link.');
    }
    const row = await this.repository.update(userId, id, input);
    if (!row) throw AppError.notFound('Referência');
    return toReference(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.repository.delete(userId, id);
    if (count === 0) throw AppError.notFound('Referência');
  }
}
