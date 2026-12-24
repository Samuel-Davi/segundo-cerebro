import { describe, expect, it } from 'vitest';
import { normalizeName } from './common';
import {
  createProjectSchema,
  createProjectStepSchema,
  projectSchema,
  updateProjectSchema,
  updateProjectStepSchema,
} from './project';

describe('project schemas', () => {
  it('accepts only http(s) links', () => {
    expect(
      createProjectSchema.safeParse({ name: 'Routinely', url: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      createProjectSchema.safeParse({ name: 'Routinely', url: 'https://github.com/x/routinely' })
        .success,
    ).toBe(true);
    expect(
      createProjectSchema.safeParse({ name: 'Local', url: 'http://localhost:3100' }).success,
    ).toBe(true);
  });

  it('requires at least one field to update and accepts null to clear optional ones', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
    expect(updateProjectSchema.parse({ description: null, url: null })).toEqual({
      description: null,
      url: null,
    });
    expect(updateProjectSchema.safeParse({ name: null }).success).toBe(false);
  });

  it('checks the progress fields', () => {
    const create = (extra: object) =>
      createProjectSchema.safeParse({ name: 'Padaria', ...extra }).success;
    expect(create({ stage: 'ACTIVE', goal: 'a'.repeat(200), dueOn: '2026-12-30' })).toBe(true);
    expect(create({ goal: 'a'.repeat(201) })).toBe(false);
    expect(create({ goal: '  ' })).toBe(false);
    expect(create({ dueOn: '2026-13-01' })).toBe(false);
    expect(updateProjectSchema.safeParse({ stage: null }).success).toBe(false);
    expect(updateProjectSchema.parse({ goal: null, dueOn: null })).toEqual({
      goal: null,
      dueOn: null,
    });
  });

  it('checks steps', () => {
    expect(createProjectStepSchema.safeParse({ text: '  ' }).success).toBe(false);
    expect(createProjectStepSchema.safeParse({ text: 'a'.repeat(201) }).success).toBe(false);
    expect(createProjectStepSchema.parse({ text: ' Testar ' })).toEqual({ text: 'Testar' });
    expect(updateProjectStepSchema.safeParse({}).success).toBe(false);
    expect(updateProjectStepSchema.parse({ done: false })).toEqual({ done: false });
  });

  it('reads a project from an API that does not send pushedAt yet', () => {
    const project = {
      id: '7b0c8c1e-4a53-4d0c-9f43-1d5a1c0e2f10',
      name: 'Padaria',
      description: null,
      url: null,
      pinned: false,
      plannedCount: 0,
      appliedCount: 0,
      createdAt: '2026-12-01T10:00:00.000Z',
      stage: 'ACTIVE',
      goal: null,
      dueOn: null,
      important: false,
      progressAt: null,
      nextStep: null,
      openSteps: 0,
      doneSteps: 0,
    };
    expect(projectSchema.parse(project)).toEqual({ ...project, pushedAt: null });
    const pushedAt = '2026-12-21T14:30:00.000Z';
    expect(projectSchema.parse({ ...project, pushedAt })).toEqual({ ...project, pushedAt });
  });

  it('normalizes names for uniqueness', () => {
    expect(normalizeName(' Routinely ')).toBe(normalizeName('routinely'));
  });
});
