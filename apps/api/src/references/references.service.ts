import { Injectable } from '@nestjs/common';
import type {
  CreateReferenceInput,
  Reference,
  UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { toReference } from './references.mapper';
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

  async update(userId: string, id: string, input: UpdateReferenceInput): Promise<Reference> {
    const row = await this.repository.update(userId, id, input);
    if (!row) throw AppError.notFound('Referência');
    return toReference(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.repository.delete(userId, id);
    if (count === 0) throw AppError.notFound('Referência');
  }
}
