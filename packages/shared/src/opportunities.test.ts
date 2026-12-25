import { describe, expect, it } from 'vitest';
import {
  belongsInSummary,
  groupOpportunities,
  OPPORTUNITY_OUTCOME_TEXT,
  opportunitiesAttention,
  opportunityGroup,
  opportunityText,
  outcomesFor,
  silentDays,
  stagesFor,
} from './opportunities';
import type { Opportunity } from './schemas/opportunity';

const TZ = 'America/Manaus';
const TODAY = '2027-01-10';
const now = new Date('2027-01-10T12:00:00Z');

/** The date `days` from today. */
const day = (days: number) =>
  new Date(Date.parse(TODAY) + days * 86_400_000).toISOString().slice(0, 10);

const item = (overrides: Partial<Opportunity> = {}): Opportunity => ({
  id: 'a',
  kind: 'JOB',
  organization: 'Empresa A',
  title: 'Dev júnior',
  url: null,
  place: null,
  source: null,
  score: null,
  summary: null,
  notes: null,
  stage: 'TO_DECIDE',
  outcome: null,
  closedOn: null,
  closesOn: null,
  appliedOn: null,
  repliedOn: null,
  eventOn: null,
  eventTime: null,
  imported: false,
  createdAt: '2027-01-09T12:00:00Z',
  ...overrides,
});
const applied = (overrides: Partial<Opportunity> = {}) => item({ stage: 'APPLIED', ...overrides });
const interview = (overrides: Partial<Opportunity> = {}) =>
  item({ stage: 'INTERVIEW', ...overrides });
const exam = (overrides: Partial<Opportunity> = {}) => applied({ kind: 'EXAM', ...overrides });

const group = (o: Opportunity) => opportunityGroup(o, TZ, now);
const text = (o: Opportunity) => opportunityText(o, TZ, now);

describe('stages and outcomes by kind', () => {
  it('gives exams no interview or offer', () => {
    expect(stagesFor('JOB')).toEqual(['TO_DECIDE', 'APPLIED', 'INTERVIEW', 'OFFER']);
    expect(stagesFor('EXAM')).toEqual(['TO_DECIDE', 'APPLIED']);
  });

  it('gives each kind its own outcomes', () => {
    expect(outcomesFor('JOB', 'TO_DECIDE')).toEqual(['NOT_INTERESTED']);
    expect(outcomesFor('EXAM', 'TO_DECIDE')).toEqual(['NOT_INTERESTED']);
    expect(outcomesFor('JOB', 'APPLIED')).toEqual([
      'NO_REPLY',
      'REJECTED',
      'ACCEPTED',
      'WITHDRAWN',
    ]);
    expect(outcomesFor('EXAM', 'APPLIED')).toEqual(['PASSED', 'FAILED', 'WITHDRAWN']);
  });
});

describe('silentDays', () => {
  const silent = (o: Opportunity) => silentDays(o, TODAY);

  it('counts from the latest of application, reply and past interview', () => {
    expect(silent(applied({ appliedOn: day(-30) }))).toBe(30);
    expect(silent(applied({ appliedOn: day(-30), repliedOn: day(-3) }))).toBe(3);
    expect(silent(interview({ appliedOn: day(-30), eventOn: day(-11) }))).toBe(11);
    expect(silent(interview({ appliedOn: day(-30), repliedOn: day(-2), eventOn: day(-11) }))).toBe(
      2,
    );
    expect(silent(interview({ appliedOn: day(-30), eventOn: day(0) }))).toBe(0);
  });

  it('is null with a future interview or without any date', () => {
    expect(silent(interview({ appliedOn: day(-30), eventOn: day(1) }))).toBeNull();
    expect(silent(applied())).toBeNull();
  });

  it('ignores the event date of a job that is not in interview', () => {
    expect(silent(applied({ appliedOn: day(-30), eventOn: day(1) }))).toBe(30);
  });

  it('is only for open jobs that were applied to or are in interview', () => {
    const appliedOn = day(-30);
    expect(silent(item({ appliedOn }))).toBeNull();
    expect(silent(item({ stage: 'OFFER', appliedOn }))).toBeNull();
    expect(silent(applied({ appliedOn, outcome: 'NO_REPLY' }))).toBeNull();
    expect(silent(exam({ appliedOn }))).toBeNull();
  });
});

describe('opportunityGroup', () => {
  it('calls a job silent after more than 10 days', () => {
    expect(group(applied({ appliedOn: day(-10) }))).toBe('WAITING');
    expect(group(applied({ appliedOn: day(-11) }))).toBe('SILENT');
  });

  it('does not call a job with a future interview silent', () => {
    expect(group(interview({ appliedOn: day(-30), eventOn: day(20) }))).toBe('WAITING');
  });

  it('takes events from today to 7 days ahead as soon', () => {
    const at = (days: number) => group(interview({ appliedOn: day(-30), eventOn: day(days) }));
    expect(at(-11)).toBe('SILENT');
    expect(at(0)).toBe('SOON');
    expect(at(7)).toBe('SOON');
    expect(at(8)).toBe('WAITING');
    expect(group(exam({ eventOn: day(0) }))).toBe('SOON');
    expect(group(exam({ eventOn: day(-1) }))).toBe('WAITING');
  });

  it('counts the event date only for a job in interview and an exam applied to', () => {
    expect(group(applied({ appliedOn: day(-1), eventOn: day(2) }))).toBe('WAITING');
    expect(group(item({ kind: 'EXAM', eventOn: day(2) }))).toBe('TO_DECIDE');
  });

  it('closes what has an outcome or missed the deadline', () => {
    expect(group(applied({ outcome: 'REJECTED' }))).toBe('CLOSED');
    expect(group(item({ closesOn: day(0) }))).toBe('TO_DECIDE');
    expect(group(item({ closesOn: day(-1) }))).toBe('CLOSED');
    expect(group(applied({ appliedOn: day(-1), closesOn: day(-1) }))).toBe('WAITING');
  });

  it('gives 14 days to decide when there is no closing date', () => {
    expect(group(item({ createdAt: `${day(-14)}T12:00:00Z` }))).toBe('TO_DECIDE');
    expect(group(item({ createdAt: `${day(-15)}T12:00:00Z` }))).toBe('CLOSED');
    // Already 14 days ago in UTC, still 15 in Manaus.
    expect(group(item({ createdAt: `${day(-14)}T02:00:00Z` }))).toBe('CLOSED');
    expect(group(item({ createdAt: `${day(-30)}T12:00:00Z`, closesOn: day(3) }))).toBe('TO_DECIDE');
  });

  it('puts offers in their own group', () => {
    expect(group(item({ stage: 'OFFER', appliedOn: day(-30) }))).toBe('OFFER');
  });
});

describe('groupOpportunities', () => {
  const ids = (list: Opportunity[]) =>
    groupOpportunities(list, TZ, now).map((g) => [g.group, g.items.map((o) => o.id)]);

  it('lists the groups in screen order, without the empty ones', () => {
    expect(
      ids([
        item({ id: 'closed', outcome: 'NOT_INTERESTED', closedOn: day(0) }),
        applied({ id: 'waiting', appliedOn: day(-1) }),
        item({ id: 'decide' }),
        applied({ id: 'silent', appliedOn: day(-11) }),
        exam({ id: 'soon', eventOn: day(1) }),
        item({ id: 'offer', stage: 'OFFER' }),
      ]).map(([name]) => name),
    ).toEqual(['OFFER', 'SOON', 'SILENT', 'TO_DECIDE', 'WAITING', 'CLOSED']);
    expect(ids([item({ id: 'decide' })])).toEqual([['TO_DECIDE', ['decide']]]);
    expect(ids([])).toEqual([]);
  });

  it('orders soon by the nearest event, then by the oldest application', () => {
    expect(
      ids([
        exam({ id: 'later', eventOn: day(5), appliedOn: day(-9) }),
        exam({ id: 'recent', eventOn: day(2), appliedOn: day(-1) }),
        exam({ id: 'old', eventOn: day(2), appliedOn: day(-9) }),
      ]),
    ).toEqual([['SOON', ['old', 'recent', 'later']]]);
  });

  it('orders waiting by upcoming events first, then by the oldest application', () => {
    expect(
      ids([
        applied({ id: 'no-date' }),
        applied({ id: 'recent', appliedOn: day(-1) }),
        exam({ id: 'sat', eventOn: day(-5), appliedOn: day(-9) }),
        exam({ id: 'far', eventOn: day(60) }),
        exam({ id: 'near', eventOn: day(20) }),
      ]),
    ).toEqual([['WAITING', ['near', 'far', 'sat', 'recent', 'no-date']]]);
  });

  it('orders silent by the longest silence', () => {
    expect(
      ids([applied({ id: 'b', appliedOn: day(-11) }), applied({ id: 'a', appliedOn: day(-18) })]),
    ).toEqual([['SILENT', ['a', 'b']]]);
  });

  it('orders what is to decide by closing date, then by score', () => {
    expect(
      ids([
        item({ id: 'none' }),
        item({ id: 'low', score: 70 }),
        item({ id: 'high', score: 90 }),
        item({ id: 'later', closesOn: day(9), score: 99 }),
        item({ id: 'sooner', closesOn: day(2) }),
      ]),
    ).toEqual([['TO_DECIDE', ['sooner', 'later', 'high', 'low', 'none']]]);
  });

  it('orders closed by the latest, with the expired ones at the end', () => {
    expect(
      ids([
        item({ id: 'expired', closesOn: day(-1) }),
        applied({ id: 'old', outcome: 'REJECTED', closedOn: day(-9) }),
        applied({ id: 'new', outcome: 'NO_REPLY', closedOn: day(-1) }),
      ]),
    ).toEqual([['CLOSED', ['new', 'old', 'expired']]]);
  });
});

describe('opportunityText', () => {
  it('tells an upcoming event', () => {
    expect(text(interview({ eventOn: day(0), eventTime: '14:00' }))).toBe('Entrevista hoje, 14:00');
    expect(text(exam({ eventOn: day(1) }))).toBe('Prova amanhã');
    expect(text(exam({ eventOn: day(5) }))).toBe('Prova em 5 dias');
    expect(text(exam({ eventOn: day(7) }))).toBe('Prova em 7 dias');
    expect(text(exam({ eventOn: day(8) }))).toBe('Prova em 18/01');
  });

  it('tells a distant event by its date, with the year when it is not this one', () => {
    expect(text(interview({ eventOn: '2027-01-20', eventTime: '14:00' }))).toBe(
      'Entrevista em 20/01, 14:00',
    );
    expect(text(exam({ eventOn: '2027-03-07' }))).toBe('Prova em 07/03');
    expect(text(exam({ eventOn: '2028-03-07' }))).toBe('Prova em 07/03/2028');
  });

  it('tells a past event that is not silence yet', () => {
    expect(text(interview({ eventOn: day(-4), eventTime: '14:00' }))).toBe('Entrevista há 4 dias');
    expect(text(interview({ eventOn: day(-1) }))).toBe('Entrevista há 1 dia');
    expect(text(exam({ eventOn: day(-5) }))).toBe('Prova há 5 dias, aguardando resultado');
    expect(text(exam({ eventOn: day(-30) }))).toBe('Prova há 30 dias, aguardando resultado');
  });

  it('tells a missing date', () => {
    expect(text(interview())).toBe('Entrevista sem data');
    expect(text(exam())).toBe('Prova sem data');
  });

  it('tells how long there is no reply', () => {
    expect(text(applied({ appliedOn: day(-11) }))).toBe('Sem resposta há 11 dias');
    expect(text(interview({ eventOn: day(-11) }))).toBe('Sem resposta há 11 dias');
  });

  it('tells how long ago a job was applied to, even after a reply', () => {
    expect(text(applied({ appliedOn: day(0) }))).toBe('Aplicada hoje');
    expect(text(applied({ appliedOn: day(-1) }))).toBe('Aplicada há 1 dia');
    expect(text(applied({ appliedOn: day(-4) }))).toBe('Aplicada há 4 dias');
    expect(text(applied({ appliedOn: day(-30), repliedOn: day(-2) }))).toBe('Aplicada há 30 dias');
    expect(text(applied())).toBe('Aplicada');
  });

  it('tells an offer', () => {
    expect(text(item({ stage: 'OFFER' }))).toBe('Proposta recebida');
  });

  it('tells the deadline and the score of what is to decide', () => {
    expect(text(item({ kind: 'EXAM', closesOn: '2027-01-18' }))).toBe('Inscrição até 18/01');
    expect(text(item({ closesOn: '2028-01-04' }))).toBe('Candidatura até 04/01/2028');
    expect(text(item({ kind: 'EXAM', closesOn: day(0) }))).toBe('Inscrição acaba hoje');
    expect(text(item({ kind: 'EXAM', closesOn: day(1) }))).toBe('Inscrição acaba amanhã');
    expect(text(item({ closesOn: day(3), score: 82 }))).toBe(
      'Candidatura acaba em 3 dias · Nota 82',
    );
    expect(text(item({ score: 82 }))).toBe('Nota 82');
    expect(text(item({ score: 0 }))).toBe('Nota 0');
    expect(text(item())).toBeNull();
  });

  it('tells how it ended', () => {
    expect(OPPORTUNITY_OUTCOME_TEXT).toEqual({
      NOT_INTERESTED: 'Não me interessa',
      NO_REPLY: 'Não respondeu',
      REJECTED: 'Recusada',
      ACCEPTED: 'Aceita',
      PASSED: 'Aprovado',
      FAILED: 'Não passei',
      WITHDRAWN: 'Desisti',
    });
    expect(text(applied({ outcome: 'NO_REPLY', appliedOn: day(-30) }))).toBe('Não respondeu');
    expect(text(item({ closesOn: day(-1), score: 82 }))).toBe('Passou do prazo');
    expect(text(item({ closesOn: day(-1), outcome: 'NOT_INTERESTED' }))).toBe('Não me interessa');
  });
});

describe('opportunitiesAttention', () => {
  it('lists events, then closing deadlines, then silence', () => {
    const list = [
      applied({ id: 'silent-11', appliedOn: day(-11) }),
      item({ id: 'closes-7', closesOn: day(7) }),
      applied({ id: 'silent-18', appliedOn: day(-18) }),
      exam({ id: 'event-7', eventOn: day(7) }),
      item({ id: 'closes-0', closesOn: day(0) }),
      interview({ id: 'event-0', eventOn: day(0) }),
      item({ id: 'closes-8', closesOn: day(8) }),
      item({ id: 'closed-yesterday', closesOn: day(-1) }),
      exam({ id: 'event-8', eventOn: day(8) }),
      applied({ id: 'waiting', appliedOn: day(-10) }),
      applied({ id: 'done', appliedOn: day(-30), outcome: 'NO_REPLY' }),
      item({ id: 'offer', stage: 'OFFER' }),
    ];
    expect(
      opportunitiesAttention(list, TZ, now).map((a) => [a.opportunity.id, a.reason, a.days]),
    ).toEqual([
      ['event-0', 'EVENT', 0],
      ['event-7', 'EVENT', 7],
      ['closes-0', 'CLOSING', 0],
      ['closes-7', 'CLOSING', 7],
      ['silent-18', 'SILENT', 18],
      ['silent-11', 'SILENT', 11],
    ]);
  });
});

describe('belongsInSummary', () => {
  it('repeats silence weekly from the 11th day, and the other reasons every day', () => {
    const opportunity = item();
    const silence = (days: number) => belongsInSummary({ opportunity, reason: 'SILENT', days });
    expect([11, 12, 17, 18, 25].map(silence)).toEqual([true, false, false, true, true]);
    expect(belongsInSummary({ opportunity, reason: 'EVENT', days: 1 })).toBe(true);
    expect(belongsInSummary({ opportunity, reason: 'CLOSING', days: 2 })).toBe(true);
  });
});
