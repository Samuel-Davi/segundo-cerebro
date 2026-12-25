import type { Opportunity as OpportunityRow } from '@prisma/client';
import type { Opportunity } from '@segundo-cerebro/shared';
import { toLocalDate } from '../learnings/learnings.mapper';

const date = (value: Date | null) => (value ? toLocalDate(value) : null);

/** Database row → public `Opportunity`; `externalId` and `edited` stay inside the API. */
export function toOpportunity(row: OpportunityRow): Opportunity {
  return {
    id: row.id,
    kind: row.kind,
    organization: row.organization,
    title: row.title,
    url: row.url,
    place: row.place,
    source: row.source,
    score: row.score,
    summary: row.summary,
    notes: row.notes,
    stage: row.stage,
    outcome: row.outcome,
    closedOn: date(row.closedOn),
    closesOn: date(row.closesOn),
    appliedOn: date(row.appliedOn),
    repliedOn: date(row.repliedOn),
    eventOn: date(row.eventOn),
    eventTime: row.eventTime,
    imported: row.externalId !== null,
    createdAt: row.createdAt.toISOString(),
  };
}
