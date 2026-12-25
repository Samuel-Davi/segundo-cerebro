import { describe, expect, it } from 'vitest';
import {
  createOpportunitySchema,
  importedOpportunitySchema,
  importOpportunitiesSchema,
  opportunitySchema,
  updateOpportunitySchema,
} from './opportunity';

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

describe('importedOpportunitySchema', () => {
  const sent = {
    externalId: 'pci:orgao-x-2027',
    kind: 'EXAM',
    organization: 'Órgão X',
    title: 'Analista de TI',
  };
  const full = {
    ...sent,
    url: 'https://exemplo.com/orgao-x',
    place: 'Manaus/AM',
    source: 'PCI Concursos',
    score: 82,
    summary: 'Prova em Manaus.',
    closesOn: '2027-01-04',
    eventOn: '2027-03-07',
  };
  const read = (extra: object) => importedOpportunitySchema.parse({ ...sent, ...extra });
  /** The fields refused, with their messages. */
  const refused = (item: unknown) =>
    importedOpportunitySchema
      .safeParse(item)
      .error?.issues.map(({ path, message }) => [path.join('.'), message]);

  it('reads a whole item, and one with only what is required', () => {
    expect(importedOpportunitySchema.parse(full)).toEqual(full);
    expect(importedOpportunitySchema.parse(sent)).toEqual(sent);
  });

  it('ignores fields that are not of the search', () => {
    expect(read({ stage: 'OFFER', outcome: 'PASSED', notes: 'x', edited: true })).toEqual(sent);
  });

  it.each([null, '', ' \n ', '\0'])('takes %j as not sent', (empty) => {
    const optional = Object.keys(full).filter((name) => !(name in sent));
    expect(read(Object.fromEntries(optional.map((name) => [name, empty])))).toEqual(sent);
    for (const name of Object.keys(sent)) {
      expect(refused({ ...sent, [name]: empty })).toEqual([[name, expect.any(String)]]);
    }
  });

  it('cuts long texts by character, to what the form accepts', () => {
    for (const [name, max] of [
      ['organization', 120],
      ['title', 200],
      ['place', 120],
      ['source', 60],
      ['summary', 500],
    ] as const) {
      expect(read({ [name]: '😀'.repeat(max) })[name]).toBe('😀'.repeat(max));
      expect(read({ [name]: ` ${'😀'.repeat(max + 1)}` })[name]).toBe('😀'.repeat(max));
      expect(read({ [name]: `${'a'.repeat(max - 1)} bc` })[name]).toBe('a'.repeat(max - 1));
      if (name !== 'summary') expect(creates({ [name]: '😀'.repeat(max) })).toBe(true);
    }
  });

  it('drops from texts what the database cannot store', () => {
    expect(read({ title: 'Dev\0 júnior\ud83d 😀' }).title).toBe('Dev júnior 😀');
  });

  it('never cuts or repairs an id or a link: it refuses them', () => {
    const url = 'https://exemplo.com/';
    expect(read({ externalId: 'a'.repeat(300) }).externalId).toHaveLength(300);
    expect(read({ url: url.padEnd(2000, 'a') }).url).toHaveLength(2000);
    for (const [name, value] of [
      ['externalId', 'a'.repeat(301)],
      ['externalId', 'a\0b'],
      ['externalId', 12],
      ['url', url.padEnd(2001, 'a')],
      ['url', `${url}\0`],
      ['url', `${url}\ud83d`],
      ['url', 'javascript:alert(1)'],
      ['url', 'exemplo.com'],
    ] as const) {
      expect(refused({ ...sent, [name]: value })).toEqual([[name, expect.any(String)]]);
    }
  });

  it('refuses a wrong kind, score, date or type, without quoting it', () => {
    for (const [name, value] of [
      ['kind', 'job'],
      ['score', 101],
      ['score', -1],
      ['score', 70.5],
      ['score', '82'],
      ['closesOn', '04/01/2027'],
      ['closesOn', '2027-02-30'],
      ['eventOn', 'amanhã'],
      ['place', ['Manaus']],
    ] as const) {
      const issues = refused({ ...sent, [name]: value });
      expect(issues).toEqual([[name, expect.any(String)]]);
      expect(JSON.stringify(issues)).not.toContain(String(value));
    }
    expect(read({ score: 0 }).score).toBe(0);
    expect(read({ score: 100 }).score).toBe(100);
    for (const item of [null, 'texto', 7, []]) {
      expect(refused(item)).toEqual([['', 'o item deve ser um objeto']]);
    }
  });

  it('ignores the event of a job, whatever it is', () => {
    const job = { ...sent, kind: 'JOB' };
    expect(importedOpportunitySchema.parse({ ...job, eventOn: '2027-03-07' })).toEqual(job);
    expect(importedOpportunitySchema.parse({ ...job, eventOn: 'amanhã' })).toEqual(job);
  });
});

describe('importOpportunitiesSchema', () => {
  const accepts = (body: unknown) => importOpportunitiesSchema.safeParse(body).success;

  it('takes 1 to 100 items, whatever each one is', () => {
    expect(accepts({ items: [null] })).toBe(true);
    expect(accepts({ items: Array(100).fill({}) })).toBe(true);
    expect(accepts({ items: Array(101).fill({}) })).toBe(false);
    for (const body of [{ items: [] }, { items: {} }, {}, [], null, undefined]) {
      expect(accepts(body)).toBe(false);
    }
  });
});
