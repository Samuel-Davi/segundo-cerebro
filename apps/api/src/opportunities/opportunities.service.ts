import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  localToday,
  opportunityGroup,
  outcomesFor,
  stagesFor,
  type CreateOpportunityInput,
  type Opportunity,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { Clock } from '../common/clock';
import { fromLocalDate } from '../learnings/learnings.mapper';
import { toOpportunity } from './opportunities.mapper';
import { OpportunitiesRepository } from './opportunities.repository';

export interface SilentResult {
  changed: boolean;
  /** As it is now; null when it does not exist. */
  opportunity: Opportunity | null;
}

/** Changing one of these by hand makes the item `edited`; `eventOn` counts for exams only. */
const SEARCH_FIELDS = ['organization', 'title', 'url', 'place', 'source', 'closesOn'] as const;

const dateColumn = (date: string | null) => (date ? fromLocalDate(date) : null);

/** Every write locks the user and is checked against the final state, not against the patch. */
@Injectable()
export class OpportunitiesService {
  constructor(
    private readonly repository: OpportunitiesRepository,
    private readonly clock: Clock,
  ) {}

  /** Newest first; the screen does the grouping. */
  async list(userId: string): Promise<Opportunity[]> {
    return (await this.repository.findAll(userId)).map(toOpportunity);
  }

  async get(userId: string, id: string): Promise<Opportunity> {
    const row = await this.repository.findOne(userId, id);
    if (!row) throw notFound();
    return toOpportunity(row);
  }

  create(userId: string, input: CreateOpportunityInput): Promise<Opportunity> {
    const now = this.clock.now();
    return this.repository.locked(userId, async (tx, timeZone) => {
      const today = localToday(timeZone, now);
      refuseFuture(input.appliedOn, today);
      const stage = input.stage ?? 'TO_DECIDE';
      const appliedOn = stage === 'TO_DECIDE' ? null : (input.appliedOn ?? today);
      const row = await this.repository.create(tx, {
        ...input,
        userId,
        stage,
        appliedOn: dateColumn(appliedOn),
        closesOn: dateColumn(input.closesOn ?? null),
        eventOn: dateColumn(input.eventOn ?? null),
        createdAt: now,
      });
      return toOpportunity(row);
    });
  }

  update(userId: string, id: string, input: UpdateOpportunityInput): Promise<Opportunity> {
    const now = this.clock.now();
    return this.repository.locked(userId, async (tx, timeZone) => {
      const row = await this.repository.findOne(userId, id, tx);
      if (!row) throw notFound();
      const today = localToday(timeZone, now);
      refuseFuture(input.appliedOn, today);
      const data = changes(toOpportunity(row), input, today);
      return toOpportunity(await this.repository.update(tx, userId, id, data));
    });
  }

  remove(userId: string, id: string): Promise<void> {
    return this.repository.locked(userId, async (tx) => {
      const row = await this.repository.findOne(userId, id, tx);
      if (!row) throw notFound();
      if (row.externalId !== null) {
        throw AppError.conflict(
          'IMPORTED_OPPORTUNITY',
          'O que veio da busca não se apaga. Encerre.',
        );
      }
      await this.repository.delete(tx, userId, id);
    });
  }

  /** Closes as `NO_REPLY` only what is still silent (the `SILENT` group of the screen). */
  closeSilent(userId: string, id: string): Promise<SilentResult> {
    return this.changeSilent(userId, id, (item, timeZone, now) =>
      opportunityGroup(item, timeZone, now) === 'SILENT'
        ? { outcome: 'NO_REPLY', closedOn: fromLocalDate(localToday(timeZone, now)) }
        : null,
    );
  }

  /** Undoes `closeSilent`: the stage and the dates were never touched. */
  reopenSilent(userId: string, id: string): Promise<SilentResult> {
    return this.changeSilent(userId, id, (item) =>
      item.outcome === 'NO_REPLY' ? { outcome: null, closedOn: null } : null,
    );
  }

  private changeSilent(
    userId: string,
    id: string,
    decide: (
      item: Opportunity,
      timeZone: string,
      now: Date,
    ) => Prisma.OpportunityUpdateInput | null,
  ): Promise<SilentResult> {
    const now = this.clock.now();
    return this.repository.locked(userId, async (tx, timeZone) => {
      const row = await this.repository.findOne(userId, id, tx);
      if (!row) return { changed: false, opportunity: null };
      const item = toOpportunity(row);
      const data = decide(item, timeZone, now);
      if (!data) return { changed: false, opportunity: item };
      const updated = await this.repository.update(tx, userId, id, data);
      return { changed: true, opportunity: toOpportunity(updated) };
    });
  }
}

const notFound = () => AppError.notFound('Item');

function refuseFuture(appliedOn: string | undefined, today: string): void {
  if (appliedOn && appliedOn > today) {
    throw new AppError('INVALID_DATE', 'A data da candidatura não pode ser no futuro.');
  }
}

/** The columns a patch writes, with the dates that follow from it. */
function changes(
  current: Opportunity,
  { replied, ...input }: UpdateOpportunityInput,
  today: string,
): Prisma.OpportunityUpdateInput {
  /** `undefined` keeps the value, `null` clears it. */
  const next = <T>(value: T | undefined, kept: T) => (value === undefined ? kept : value);
  const stage = input.stage ?? current.stage;
  const outcome = next(input.outcome, current.outcome);
  // Saved on a closed item, news of it would never show up. With an outcome, the person decided.
  if (current.outcome && input.outcome === undefined && (replied || stage !== current.stage)) {
    throw AppError.conflict('CLOSED_OPPORTUNITY', 'Este item está encerrado. Reabra antes.');
  }
  if (!stagesFor(current.kind).includes(stage)) {
    throw new AppError('INVALID_STAGE', 'Essa etapa não vale para este tipo.');
  }
  if (replied && stage === 'TO_DECIDE') {
    throw new AppError('INVALID_STAGE', 'Marque a candidatura antes de registrar uma resposta.');
  }
  if (outcome && !outcomesFor(current.kind, stage).includes(outcome)) {
    throw new AppError('INVALID_OUTCOME', 'Esse resultado não vale para este item nesta etapa.');
  }

  const decided = stage !== 'TO_DECIDE';
  const answered =
    replied || (stage !== current.stage && (stage === 'INTERVIEW' || stage === 'OFFER'));
  const eventOn = next(input.eventOn, current.eventOn);
  const fields = current.kind === 'EXAM' ? ([...SEARCH_FIELDS, 'eventOn'] as const) : SEARCH_FIELDS;
  const edited = fields.some((field) => next(input[field], current[field]) !== current[field]);

  return {
    ...input,
    stage,
    outcome,
    // Kept while the outcome is the same one.
    closedOn: dateColumn(outcome && (outcome === current.outcome ? current.closedOn : today)),
    appliedOn: dateColumn(decided ? (input.appliedOn ?? current.appliedOn ?? today) : null),
    repliedOn: dateColumn(decided ? (answered ? today : current.repliedOn) : null),
    closesOn: dateColumn(next(input.closesOn, current.closesOn)),
    eventOn: dateColumn(eventOn),
    eventTime: eventOn ? next(input.eventTime, current.eventTime) : null,
    edited: edited || undefined,
  };
}
