import { daysBetween, STALE_DAYS } from './attention';
import type {
  Opportunity,
  OpportunityKind,
  OpportunityOutcome,
  OpportunityStage,
} from './schemas/opportunity';
import { localToday } from './week';

/** How many days ahead an event or a closing date is near. */
const SOON_DAYS = 7;
/** Without a closing date, how long an item waits for a decision. */
const DECIDE_DAYS = 14;
/** How often the morning summary repeats a silence. */
const SILENCE_REPEAT_DAYS = 7;

export function stagesFor(kind: OpportunityKind): readonly OpportunityStage[] {
  return kind === 'JOB' ? ['TO_DECIDE', 'APPLIED', 'INTERVIEW', 'OFFER'] : ['TO_DECIDE', 'APPLIED'];
}

export function outcomesFor(
  kind: OpportunityKind,
  stage: OpportunityStage,
): readonly OpportunityOutcome[] {
  if (stage === 'TO_DECIDE') return ['NOT_INTERESTED'];
  return kind === 'JOB'
    ? ['NO_REPLY', 'REJECTED', 'ACCEPTED', 'WITHDRAWN']
    : ['PASSED', 'FAILED', 'WITHDRAWN'];
}

/** In screen order. */
const GROUPS = ['OFFER', 'SOON', 'SILENT', 'TO_DECIDE', 'WAITING', 'CLOSED'] as const;
export type OpportunityGroup = (typeof GROUPS)[number];

/** The app and the bot use the same names. */
export const OPPORTUNITY_OUTCOME_TEXT: Record<OpportunityOutcome, string> = {
  NOT_INTERESTED: 'Não me interessa',
  NO_REPLY: 'Não respondeu',
  REJECTED: 'Recusada',
  ACCEPTED: 'Aceita',
  PASSED: 'Aprovado',
  FAILED: 'Não passei',
  WITHDRAWN: 'Desisti',
};

/** The date of the interview or exam, in the only stage where it counts. */
function eventDate({ kind, stage, eventOn }: Opportunity): string | null {
  return stage === (kind === 'JOB' ? 'INTERVIEW' : 'APPLIED') ? eventOn : null;
}

/** Open, still to decide, and past the closing date or waiting for too long. */
function isExpired(o: Opportunity, timeZone: string, today: string): boolean {
  if (o.outcome || o.stage !== 'TO_DECIDE') return false;
  if (o.closesOn) return o.closesOn < today;
  return daysBetween(localToday(timeZone, new Date(o.createdAt)), today) > DECIDE_DAYS;
}

/**
 * Days without news of an open job application: since the application, the last reply or the
 * interview, whichever is later. Null with an interview ahead or without any of those dates.
 */
export function silentDays(o: Opportunity, today: string): number | null {
  if (o.kind !== 'JOB' || o.outcome || (o.stage !== 'APPLIED' && o.stage !== 'INTERVIEW')) {
    return null;
  }
  const event = eventDate(o);
  if (event && event > today) return null;
  const last = [o.appliedOn, o.repliedOn, event]
    .flatMap((date) => (date ? [date] : []))
    .sort()
    .at(-1);
  return last ? daysBetween(last, today) : null;
}

export function opportunityGroup(o: Opportunity, timeZone: string, now: Date): OpportunityGroup {
  const today = localToday(timeZone, now);
  if (o.outcome || isExpired(o, timeZone, today)) return 'CLOSED';
  if (o.stage === 'TO_DECIDE') return 'TO_DECIDE';
  if (o.stage === 'OFFER') return 'OFFER';
  const event = eventDate(o);
  if (event && event >= today && daysBetween(today, event) <= SOON_DAYS) return 'SOON';
  return (silentDays(o, today) ?? 0) > STALE_DAYS ? 'SILENT' : 'WAITING';
}

/** Earliest date first, missing ones last. */
const byDate = (a: string | null, b: string | null) => (a ?? '9999').localeCompare(b ?? '9999');

function compareWithin(
  group: OpportunityGroup,
  today: string,
): (a: Opportunity, b: Opportunity) => number {
  /** A past event is no longer near: only the ones ahead count. */
  const upcoming = (o: Opportunity) => {
    const event = eventDate(o);
    return event && event >= today ? event : null;
  };
  switch (group) {
    case 'SOON':
    case 'WAITING':
      return (a, b) => byDate(upcoming(a), upcoming(b)) || byDate(a.appliedOn, b.appliedOn);
    case 'SILENT':
      return (a, b) => (silentDays(b, today) ?? 0) - (silentDays(a, today) ?? 0);
    case 'TO_DECIDE':
      return (a, b) => byDate(a.closesOn, b.closesOn) || (b.score ?? -1) - (a.score ?? -1);
    case 'CLOSED':
      // The expired ones have no `closedOn`, so they end up last.
      return (a, b) => (b.closedOn ?? '').localeCompare(a.closedOn ?? '');
    case 'OFFER':
      return () => 0;
  }
}

/** In screen order, without empty groups, each one already sorted. */
export function groupOpportunities(
  list: Opportunity[],
  timeZone: string,
  now: Date,
): { group: OpportunityGroup; items: Opportunity[] }[] {
  const today = localToday(timeZone, now);
  const byGroup = new Map<OpportunityGroup, Opportunity[]>();
  for (const o of list) {
    const group = opportunityGroup(o, timeZone, now);
    const items = byGroup.get(group);
    if (items) items.push(o);
    else byGroup.set(group, [o]);
  }
  return GROUPS.flatMap((group) => {
    const items = byGroup.get(group);
    return items ? [{ group, items: items.sort(compareWithin(group, today)) }] : [];
  });
}

const count = (days: number) => (days === 1 ? '1 dia' : `${days} dias`);
/** For a date from today to `SOON_DAYS` ahead. */
const ahead = (days: number) => (days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${count(days)}`);

/** `dd/mm`, with the year when it is not the current one. */
function shortDate(date: string, today: string): string {
  const [year, month, day] = date.split('-');
  return year === today.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

function eventText(o: Opportunity, today: string): string {
  const name = o.kind === 'JOB' ? 'Entrevista' : 'Prova';
  const event = eventDate(o);
  if (!event) return `${name} sem data`;
  const left = daysBetween(today, event);
  if (left < 0) {
    const past = `${name} há ${count(-left)}`;
    return o.kind === 'JOB' ? past : `${past}, aguardando resultado`;
  }
  const when = left <= SOON_DAYS ? ahead(left) : `em ${shortDate(event, today)}`;
  return o.eventTime ? `${name} ${when}, ${o.eventTime}` : `${name} ${when}`;
}

function decideText(o: Opportunity, today: string): string | null {
  const parts: string[] = [];
  if (o.closesOn) {
    const name = o.kind === 'JOB' ? 'Candidatura' : 'Inscrição';
    const left = daysBetween(today, o.closesOn);
    parts.push(
      left <= SOON_DAYS
        ? `${name} acaba ${ahead(left)}`
        : `${name} até ${shortDate(o.closesOn, today)}`,
    );
  }
  if (o.score !== null) parts.push(`Nota ${o.score}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** The line that explains the item, or null when there is nothing to say. */
export function opportunityText(o: Opportunity, timeZone: string, now: Date): string | null {
  const today = localToday(timeZone, now);
  if (o.outcome) return OPPORTUNITY_OUTCOME_TEXT[o.outcome];
  if (isExpired(o, timeZone, today)) return 'Passou do prazo';
  if (o.stage === 'TO_DECIDE') return decideText(o, today);
  if (o.stage === 'OFFER') return 'Proposta recebida';
  const silent = silentDays(o, today);
  if (silent !== null && silent > STALE_DAYS) return `Sem resposta há ${count(silent)}`;
  if (o.kind === 'JOB' && o.stage === 'APPLIED') {
    if (!o.appliedOn) return 'Aplicada';
    const days = daysBetween(o.appliedOn, today);
    return days === 0 ? 'Aplicada hoje' : `Aplicada há ${count(days)}`;
  }
  return eventText(o, today);
}

export interface OpportunityAttention {
  opportunity: Opportunity;
  reason: 'EVENT' | 'CLOSING' | 'SILENT';
  /** Until the event or the closing date, or without reply. */
  days: number;
}

/** Events first, then closing deadlines (both nearest first), then the longest silences. */
export function opportunitiesAttention(
  list: Opportunity[],
  timeZone: string,
  now: Date,
): OpportunityAttention[] {
  const today = localToday(timeZone, now);
  const events: OpportunityAttention[] = [];
  const closing: OpportunityAttention[] = [];
  const silences: OpportunityAttention[] = [];
  for (const opportunity of list) {
    switch (opportunityGroup(opportunity, timeZone, now)) {
      case 'SOON':
        events.push({
          opportunity,
          reason: 'EVENT',
          days: daysBetween(today, eventDate(opportunity) ?? today),
        });
        break;
      case 'TO_DECIDE': {
        const { closesOn } = opportunity;
        if (!closesOn) break;
        const days = daysBetween(today, closesOn);
        if (days <= SOON_DAYS) closing.push({ opportunity, reason: 'CLOSING', days });
        break;
      }
      case 'SILENT':
        silences.push({
          opportunity,
          reason: 'SILENT',
          days: silentDays(opportunity, today) ?? 0,
        });
        break;
    }
  }
  const nearest = (a: OpportunityAttention, b: OpportunityAttention) => a.days - b.days;
  return [
    ...events.sort(nearest),
    ...closing.sort(nearest),
    ...silences.sort((a, b) => b.days - a.days),
  ];
}

/** A silence enters the summary on its 11th day and weekly after that; the rest, every day. */
export function belongsInSummary({ reason, days }: OpportunityAttention): boolean {
  return reason !== 'SILENT' || (days - STALE_DAYS - 1) % SILENCE_REPEAT_DAYS === 0;
}
