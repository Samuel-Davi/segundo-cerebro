import { describe, expect, it } from 'vitest';
import { createOpportunitySchema, opportunitySchema, updateOpportunitySchema } from './opportunity';

const base = { kind: 'JOB', organization: 'Empresa A', title: 'Dev júnior' };
const creates = (extra: object) => createOpportunitySchema.safeParse({ ...base, ...extra }).success;
const updates = (value: object) => updateOpportunitySchema.safeParse(value).success;

describe('createOpportunitySchema', () => {
  it('requires kind, organization and title, and starts in TO_DECIDE', () => {
    expect(createOpportunitySchema.parse(base)).toEqual({ ...base, stage: 'TO_DECIDE' });
    expect(creates({ kind: 'OTHER' })).toBe(false);
    expect(creates({ kind: undefined })).toBe(false);
    expect(creates({ organization: ' ' })).toBe(false);
    expect(creates({ title: undefined })).toBe(false);
  });

  it('limits the texts and accepts only http(s) links', () => {
    for (const [field, max] of [
      ['organization', 120],
      ['title', 200],
      ['place', 120],
      ['source', 60],
      ['notes', 1000],
    ] as const) {
      expect(creates({ [field]: 'a'.repeat(max) })).toBe(true);
      expect(creates({ [field]: 'a'.repeat(max + 1) })).toBe(false);
    }
    const url = 'https://exemplo.com/';
    expect(creates({ url: url + 'a'.repeat(2000 - url.length) })).toBe(true);
    expect(creates({ url: url + 'a'.repeat(2001 - url.length) })).toBe(false);
    expect(creates({ url: 'javascript:alert(1)' })).toBe(false);
  });

  it('checks dates, and takes a time only along with the event date', () => {
    expect(creates({ closesOn: '2027-01-04', eventOn: '2027-03-07', eventTime: '14:00' })).toBe(
      true,
    );
    expect(creates({ appliedOn: '2027-01-04', stage: 'APPLIED' })).toBe(true);
    expect(creates({ closesOn: '2027-13-01' })).toBe(false);
    expect(creates({ eventOn: '2027-03-07', eventTime: '24:00' })).toBe(false);
    expect(creates({ eventOn: '2027-03-07', eventTime: '9:00' })).toBe(false);
    expect(creates({ eventTime: '14:00' })).toBe(false);
  });

  it('only starts in TO_DECIDE or APPLIED', () => {
    expect(creates({ stage: 'APPLIED' })).toBe(true);
    expect(creates({ stage: 'INTERVIEW' })).toBe(false);
    expect(creates({ stage: 'OFFER' })).toBe(false);
  });
});

describe('updateOpportunitySchema', () => {
  it('requires at least one field and adds no default', () => {
    expect(updates({})).toBe(false);
    expect(updateOpportunitySchema.parse({ replied: true })).toEqual({ replied: true });
  });

  it('clears the optional fields with null, but not the others', () => {
    const cleared = {
      url: null,
      place: null,
      source: null,
      notes: null,
      closesOn: null,
      eventOn: null,
      eventTime: null,
    };
    expect(updateOpportunitySchema.parse(cleared)).toEqual(cleared);
    for (const field of ['organization', 'title', 'stage', 'appliedOn', 'replied']) {
      expect(updates({ [field]: null })).toBe(false);
    }
  });

  it('takes any stage and outcome, null reopens, replied is only true, kind never changes', () => {
    expect(updates({ stage: 'OFFER' })).toBe(true);
    expect(updates({ outcome: 'PASSED' })).toBe(true);
    expect(updateOpportunitySchema.parse({ outcome: null })).toEqual({ outcome: null });
    expect(updates({ outcome: 'OTHER' })).toBe(false);
    expect(updates({ replied: false })).toBe(false);
    expect(updates({ eventTime: '14:00' })).toBe(true);
    expect(updates({ kind: 'EXAM' })).toBe(false);
  });
});

describe('opportunitySchema', () => {
  it('reads an item as the API sends it', () => {
    const item = {
      id: '0b9f6c1e-3a52-4f0e-9d55-6a1c2b7e8f90',
      kind: 'EXAM',
      organization: 'Órgão X',
      title: 'Analista de TI',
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
      appliedOn: '2027-01-02',
      repliedOn: null,
      eventOn: '2027-03-07',
      eventTime: null,
      imported: true,
      createdAt: '2027-01-01T12:00:00.000Z',
    };
    expect(opportunitySchema.parse(item)).toEqual(item);
  });
});
