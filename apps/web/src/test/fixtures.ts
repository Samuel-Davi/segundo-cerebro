import type { Opportunity, Project } from '@segundo-cerebro/shared';

let counter = 0;
/** Deterministic, valid UUIDs for fixtures. */
export const uuid = (seed?: number): string => {
  const value = seed ?? (counter += 1);
  return `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`;
};

export const projectFixture = (overrides: Partial<Project> = {}): Project => ({
  id: uuid(30),
  name: 'Routinely',
  description: null,
  url: null,
  pinned: false,
  plannedCount: 0,
  appliedCount: 0,
  createdAt: '2026-12-10T12:00:00.000Z',
  stage: 'ACTIVE',
  goal: null,
  dueOn: null,
  important: false,
  progressAt: '2026-12-10T12:00:00.000Z',
  pushedAt: null,
  nextStep: null,
  openSteps: 0,
  doneSteps: 0,
  ...overrides,
});

/** An invented job, applied to and still within the time to wait for a reply. */
export const opportunityFixture = (overrides: Partial<Opportunity> = {}): Opportunity => ({
  id: uuid(80),
  kind: 'JOB',
  organization: 'Empresa A',
  title: 'Estágio full stack',
  url: null,
  place: null,
  source: null,
  score: null,
  summary: null,
  notes: null,
  stage: 'APPLIED',
  outcome: null,
  closedOn: null,
  closesOn: null,
  appliedOn: '2026-12-06',
  repliedOn: null,
  eventOn: null,
  eventTime: null,
  imported: false,
  createdAt: '2026-12-05T12:00:00.000Z',
  ...overrides,
});
