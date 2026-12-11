import { HttpStatus, Injectable } from '@nestjs/common';
import {
  appliedPercent,
  localToday,
  localWeekRange,
  type CreateLearningInput,
  type Learning,
  type LearningFilters,
  type LearningStats,
  type SetLinkInput,
  type UpdateLearningInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { Clock } from '../common/clock';
import { fromLocalDate, toLearning, type LearningRow } from './learnings.mapper';
import { LearningsRepository } from './learnings.repository';

@Injectable()
export class LearningsService {
  constructor(
    private readonly repository: LearningsRepository,
    private readonly clock: Clock,
  ) {}

  async list(userId: string, filters: LearningFilters): Promise<Learning[]> {
    return (await this.repository.findAll(userId, filters)).map(toLearning);
  }

  async get(userId: string, id: string): Promise<Learning> {
    return found(await this.repository.findOne(userId, id));
  }

  async stats(userId: string): Promise<LearningStats> {
    const timezone = await this.repository.timezone(userId);
    const counts = await this.repository.stats(userId, localWeekRange(timezone, this.clock.now()));
    return { ...counts, appliedPercent: appliedPercent(counts.applied, counts.total) };
  }

  async create(userId: string, input: CreateLearningInput): Promise<Learning> {
    return toLearning(await this.repository.create(userId, input));
  }

  async update(userId: string, id: string, input: UpdateLearningInput): Promise<Learning> {
    return found(await this.repository.update(userId, id, input));
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.repository.delete(userId, id);
    if (count === 0) throw AppError.notFound('Aprendizado');
  }

  /**
   * `APPLIED` stamps the given date, or today in the user's time zone; never a future date.
   * `PLANNED` clears the stamp (a date sent with it is ignored).
   */
  async setLink(
    userId: string,
    id: string,
    projectId: string,
    input: SetLinkInput,
  ): Promise<Learning> {
    let appliedAt: Date | null = null;
    if (input.status === 'APPLIED') {
      const today = localToday(await this.repository.timezone(userId), this.clock.now());
      const date = input.appliedAt ?? today;
      // Same-length ISO dates compare correctly as strings.
      if (date > today) {
        throw new AppError(
          'APPLIED_DATE_IN_FUTURE',
          'A data do carimbo não pode estar no futuro.',
          HttpStatus.BAD_REQUEST,
        );
      }
      appliedAt = fromLocalDate(date);
    }
    return found(await this.repository.setLink(userId, id, projectId, input.status, appliedAt));
  }

  async removeLink(userId: string, id: string, projectId: string): Promise<Learning> {
    return found(await this.repository.removeLink(userId, id, projectId));
  }
}

function found(row: LearningRow | null): Learning {
  if (!row) throw AppError.notFound('Aprendizado');
  return toLearning(row);
}
