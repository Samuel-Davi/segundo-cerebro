import { describe, expect, it } from 'vitest';
import { attentionText, projectAttention, sortByAttention } from './attention';
import type { Project } from './schemas/project';

const TZ = 'America/Manaus';
/** 23:30 of the 23rd in Manaus, already the 24th in UTC. */
const now = new Date('2026-12-24T03:30:00Z');

type Input = Pick<Project, 'stage' | 'dueOn' | 'important' | 'progressAt' | 'pushedAt'>;
const at = (overrides: Partial<Input> = {}): Input => ({
  stage: 'ACTIVE',
  dueOn: null,
  important: false,
  progressAt: '2026-12-23T12:00:00Z',
  pushedAt: null,
  ...overrides,
});
const of = (overrides: Partial<Input>) => projectAttention(at(overrides), TZ, now);

describe('projectAttention', () => {
  it('flags the due date by the calendar day in the time zone', () => {
    expect(of({ dueOn: '2026-12-20' })).toEqual({ reason: 'OVERDUE', days: 3 });
    expect(of({ dueOn: '2026-12-23' })).toEqual({ reason: 'DUE_SOON', days: 0 });
    expect(of({ dueOn: '2026-12-30' })).toEqual({ reason: 'DUE_SOON', days: 7 });
    expect(of({ dueOn: '2026-12-31' })).toEqual({ reason: 'NONE', days: 0 });
  });

  it('takes the first reason that applies', () => {
    expect(of({ dueOn: '2026-12-31', important: true })).toEqual({ reason: 'IMPORTANT', days: 0 });
    expect(of({ important: true, dueOn: '2026-12-20' }).reason).toBe('OVERDUE');
  });

  it('calls a project stale after more than 10 days without progress', () => {
    expect(of({ progressAt: '2026-12-13T12:00:00Z' }).reason).toBe('NONE');
    expect(of({ progressAt: '2026-12-12T12:00:00Z' })).toEqual({ reason: 'STALE', days: 11 });
    // Already the 13th in UTC, still the 12th in Manaus.
    expect(of({ progressAt: '2026-12-13T02:00:00Z' })).toEqual({ reason: 'STALE', days: 11 });
  });

  it('counts the last push as news, whichever is later', () => {
    const old = '2026-12-01T12:00:00Z';
    expect(of({ progressAt: old, pushedAt: '2026-12-20T12:00:00Z' }).reason).toBe('NONE');
    expect(of({ progressAt: old, pushedAt: '2026-12-12T12:00:00Z' })).toEqual({
      reason: 'STALE',
      days: 11,
    });
    expect(of({ progressAt: '2026-12-12T12:00:00Z', pushedAt: old })).toEqual({
      reason: 'STALE',
      days: 11,
    });
    expect(of({ progressAt: '2026-12-20T12:00:00Z', pushedAt: null }).reason).toBe('NONE');
  });

  it('only looks at active projects', () => {
    expect(of({ stage: 'PAUSED', dueOn: '2026-12-20' }).reason).toBe('NONE');
    expect(of({ stage: null, important: true }).reason).toBe('NONE');
  });
});

describe('sortByAttention', () => {
  it('orders by reason, then the oldest due date, then importance, keeping the given order', () => {
    const named = (name: string, overrides: Partial<Input> = {}) => ({ name, ...at(overrides) });
    const shuffled = [
      named('Resto A'),
      named('Parado', { progressAt: '2026-12-01T12:00:00Z' }),
      named('Perto', { dueOn: '2026-12-25' }),
      named('Vencido 1', { dueOn: '2026-12-22' }),
      named('Importante', { important: true }),
      named('Perto importante', { dueOn: '2026-12-25', important: true }),
      named('Resto B'),
      named('Vencido 5', { dueOn: '2026-12-18' }),
    ];
    const input = shuffled.map((p) => p.name);
    expect(sortByAttention(shuffled, TZ, now).map((p) => p.name)).toEqual([
      'Vencido 5',
      'Vencido 1',
      'Perto importante',
      'Perto',
      'Importante',
      'Parado',
      'Resto A',
      'Resto B',
    ]);
    expect(shuffled.map((p) => p.name)).toEqual(input);
  });
});

describe('attentionText', () => {
  it('writes the reason in pt-BR', () => {
    expect(attentionText({ reason: 'OVERDUE', days: 1 })).toBe('Venceu há 1 dia');
    expect(attentionText({ reason: 'OVERDUE', days: 3 })).toBe('Venceu há 3 dias');
    expect(attentionText({ reason: 'DUE_SOON', days: 0 })).toBe('Vence hoje');
    expect(attentionText({ reason: 'DUE_SOON', days: 1 })).toBe('Vence amanhã');
    expect(attentionText({ reason: 'DUE_SOON', days: 5 })).toBe('Vence em 5 dias');
    expect(attentionText({ reason: 'IMPORTANT', days: 0 })).toBe('Importante');
    expect(attentionText({ reason: 'STALE', days: 14 })).toBe('Sem novidade há 14 dias');
    expect(attentionText({ reason: 'NONE', days: 0 })).toBeNull();
  });
});
