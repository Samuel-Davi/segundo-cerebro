import { describe, expect, it } from 'vitest';
import {
  appliedPercent,
  createLearningSchema,
  learningFiltersSchema,
  setLinkSchema,
  updateLearningSchema,
} from './learning';

const id = '3f2b8c1e-9a4d-4f6b-8c2a-1d5e7f9a0b3c';

describe('learning schemas', () => {
  it('requires only the source kind and a non-blank idea of up to 2000 characters', () => {
    expect(createLearningSchema.safeParse({ sourceKind: 'CLASS', idea: '  ' }).success).toBe(false);
    expect(createLearningSchema.parse({ sourceKind: 'CLASS', idea: ' Índices ' })).toEqual({
      sourceKind: 'CLASS',
      idea: 'Índices',
    });
    expect(
      createLearningSchema.safeParse({ sourceKind: 'CLASS', idea: 'x'.repeat(2001) }).success,
    ).toBe(false);
    expect(createLearningSchema.safeParse({ idea: 'Índices' }).success).toBe(false);
  });

  it('rejects more than 10 or repeated theme and project ids', () => {
    const base = { sourceKind: 'BOOK', idea: 'Índices' };
    const eleven = Array.from({ length: 11 }, () => crypto.randomUUID());
    expect(createLearningSchema.safeParse({ ...base, themeIds: eleven }).success).toBe(false);
    expect(createLearningSchema.safeParse({ ...base, projectIds: [id, id] }).success).toBe(false);
    expect(createLearningSchema.safeParse({ ...base, projectIds: [id] }).success).toBe(true);
  });

  it('requires at least one field to update and accepts null to clear optional text', () => {
    expect(updateLearningSchema.safeParse({}).success).toBe(false);
    expect(updateLearningSchema.parse({ howToApply: null })).toEqual({ howToApply: null });
    expect(updateLearningSchema.parse({ sourceTitle: null })).toEqual({ sourceTitle: null });
    expect(updateLearningSchema.safeParse({ idea: null }).success).toBe(false);
  });

  it('accepts only real calendar dates on a stamp', () => {
    expect(setLinkSchema.safeParse({ status: 'APPLIED', appliedAt: '2026-13-01' }).success).toBe(
      false,
    );
    expect(setLinkSchema.safeParse({ status: 'APPLIED', appliedAt: '2026-02-30' }).success).toBe(
      false,
    );
    expect(setLinkSchema.parse({ status: 'APPLIED', appliedAt: '2026-12-11' })).toEqual({
      status: 'APPLIED',
      appliedAt: '2026-12-11',
    });
  });

  it('filters by link status, including learnings without any link', () => {
    expect(learningFiltersSchema.parse({})).toEqual({});
    expect(learningFiltersSchema.parse({ status: 'NONE' })).toEqual({ status: 'NONE' });
    expect(learningFiltersSchema.safeParse({ theme: 'abc' }).success).toBe(false);
  });

  it('rounds the applied percentage and returns 0 without learnings', () => {
    expect(appliedPercent(3, 8)).toBe(38);
    expect(appliedPercent(0, 0)).toBe(0);
  });
});
