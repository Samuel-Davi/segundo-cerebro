import type { Project } from '@segundo-cerebro/shared';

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
