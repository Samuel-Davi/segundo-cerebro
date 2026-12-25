import { Inject, Injectable } from '@nestjs/common';
import type { Opportunity as OpportunityRow, Prisma } from '@prisma/client';
import {
  importedOpportunitySchema,
  type ImportedOpportunity,
  type ImportResponse,
  type ImportResult,
} from '@segundo-cerebro/shared';
import { Clock } from '../common/clock';
import { fromLocalDate } from '../learnings/learnings.mapper';
import { UsersRepository } from '../users/users.repository';
import { IMPORT_CONFIG, type ImportConfig } from './import-config';
import { toOpportunity } from './opportunities.mapper';
import { OpportunitiesRepository } from './opportunities.repository';

/** What the search knows about an item, besides who it is. */
type Fields = Omit<ImportedOpportunity, 'externalId' | 'kind'>;

/** Saves what the job search found, without ever undoing what the person marked. */
@Injectable()
export class ImportService {
  constructor(
    @Inject(IMPORT_CONFIG) private readonly config: ImportConfig | null,
    private readonly users: UsersRepository,
    private readonly repository: OpportunitiesRepository,
    private readonly clock: Clock,
  ) {}

  /** One result for each item, in the same order. Of a repeated `externalId`, only the last counts. */
  async run(items: unknown[]): Promise<ImportResponse> {
    const userId = await this.ownerId();
    const keys = items.map((item, index) => receivedId(item) || index);
    const last = new Map(keys.map((key, index) => [key, index]));

    const results = new Map<string | number, ImportResult>();
    const valid: { item: ImportedOpportunity; index: number }[] = [];
    for (const [key, index] of last) {
      const { data: item, error } = importedOpportunitySchema.safeParse(items[index]);
      if (item) {
        valid.push({ item, index });
      } else {
        const reasons = error.issues.map(({ path, message }) => [...path, message].join(': '));
        results.set(key, rejected(receivedId(items[index]), reasons.join('; ')));
      }
    }
    for (const result of await this.save(userId, valid)) results.set(result.externalId, result);
    return { items: keys.map((key) => results.get(key)!) };
  }

  /** The person the search works for, whatever session the request may carry. */
  private async ownerId(): Promise<string> {
    const user =
      this.config && (await withoutValues(this.users.findByEmail(this.config.userEmail)));
    if (!user) throw new Error('TELEGRAM_USER_EMAIL has no account');
    return user.id;
  }

  /** All or nothing. */
  private save(
    userId: string,
    items: { item: ImportedOpportunity; index: number }[],
  ): Promise<(ImportResult & { externalId: string })[]> {
    const now = this.clock.now().getTime();
    const work = this.repository.locked(userId, async (tx) => {
      const saved = await this.repository.findImportable(
        tx,
        userId,
        items.map(({ item }) => item.externalId),
        items.flatMap(({ item }) => item.url ?? []),
      );
      const byId = new Map(saved.map((row) => [row.externalId, row]));
      const byHand = new Set(saved.filter((row) => row.externalId === null));

      const created: Prisma.OpportunityCreateManyInput[] = [];
      const results: (ImportResult & { externalId: string })[] = [];
      for (const { item, index } of items) {
        const { externalId, kind, ...fields } = item;
        const row =
          byId.get(externalId) ??
          [...byHand].find(({ url, kind: other }) => url === item.url && other === kind);
        if (!row) {
          // The list shows the newest first: this keeps the order of the send.
          const createdAt = new Date(now - index);
          created.push({ userId, externalId, kind, ...columns(fields), createdAt });
          results.push({ externalId, result: 'created', stage: 'TO_DECIDE', outcome: null });
          continue;
        }
        if (row.kind !== kind) {
          results.push(rejected(externalId, 'kind: é diferente do item já guardado'));
          continue;
        }
        const data = changes(row, item);
        if (data) await this.repository.update(tx, userId, row.id, data);
        if (data?.externalId) byHand.delete(row);
        const { stage, outcome } = row;
        results.push({ externalId, result: data ? 'updated' : 'unchanged', stage, outcome });
      }
      if (created.length > 0) await this.repository.createMany(tx, created);
      return results;
    });
    return withoutValues(work);
  }
}

/** The id as it came; null when there is none to tell the item by. */
function receivedId(item: unknown): string | null {
  const id = (item as { externalId?: unknown } | null)?.externalId;
  return typeof id === 'string' ? id : null;
}

const rejected = <T extends string | null>(externalId: T, error: string) => ({
  externalId,
  result: 'rejected' as const,
  error,
});

const columns = <T extends Partial<Fields>>({ closesOn, eventOn, ...fields }: T) => ({
  ...fields,
  closesOn: closesOn && fromLocalDate(closesOn),
  eventOn: eventOn && fromLocalDate(eventOn),
});

/**
 * What an item of the search writes over a saved one; null when nothing. One without an
 * `externalId` was typed by the person: it is linked, and counts as edited from then on.
 */
function changes(
  row: OpportunityRow,
  { externalId, kind: _kind, ...sent }: ImportedOpportunity,
): Prisma.OpportunityUpdateInput | null {
  if (row.outcome) return null;
  const link = row.externalId === null;
  const current = toOpportunity(row);
  const fields: Partial<Fields> = { ...sent };
  for (const name of Object.keys(sent) as (keyof Fields)[]) {
    const accepted = link || row.edited ? current[name] === null : current[name] !== sent[name];
    if (!accepted) delete fields[name];
  }
  if (link) return { ...columns(fields), externalId, edited: true };
  return Object.keys(fields).length > 0 ? columns(fields) : null;
}

/** A database error may quote the item or the e-mail, and the exception filter logs it whole. */
function withoutValues<T>(work: Promise<T>): Promise<T> {
  return work.catch((error: unknown) => {
    const { name, code } = error as { name?: string; code?: string };
    throw new Error(`Import failed: ${[name, code].filter(Boolean).join(' ')}`);
  });
}
