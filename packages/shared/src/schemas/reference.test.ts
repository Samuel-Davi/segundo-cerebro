import { describe, expect, it } from 'vitest';
import {
  completeUrl,
  createPrintSchema,
  createReferenceSchema,
  suggestReferenceSchema,
  updateReferenceSchema,
} from './reference';

describe('reference schemas', () => {
  it('needs only the link and the kind', () => {
    const input = { url: 'https://example.com/a', kind: 'ARTICLE' };
    expect(createReferenceSchema.parse(input)).toEqual(input);
    expect(createReferenceSchema.safeParse({ kind: 'ARTICLE' }).success).toBe(false);
  });

  it('refuses anything that is not a web link', () => {
    for (const url of ['javascript:alert(1)', 'ftp://example.com', 'data:text/html,x', 'texto'])
      expect(createReferenceSchema.safeParse({ url, kind: 'OTHER' }).success).toBe(false);
  });

  it('completes a link typed without https, never a script', () => {
    expect(completeUrl(' example.com/a?b=1 ')).toBe('https://example.com/a?b=1');
    expect(completeUrl('http://example.com')).toBe('http://example.com');
    expect(completeUrl('')).toBe('');
    const url = completeUrl('javascript:alert(1)');
    expect(createReferenceSchema.safeParse({ url, kind: 'OTHER' }).success).toBe(false);
  });

  it('clears with null; whether the link may go depends on the kind, which the API knows', () => {
    const cleared = { url: null, title: null, whyKeep: null };
    expect(updateReferenceSchema.safeParse(cleared).success).toBe(true);
    expect(updateReferenceSchema.safeParse({}).success).toBe(false);
  });

  it('never makes a print without its image', () => {
    const url = 'https://example.com';
    expect(createReferenceSchema.safeParse({ url, kind: 'PRINT' }).success).toBe(false);
    expect(updateReferenceSchema.safeParse({ kind: 'PRINT' }).success).toBe(false);
    expect(createPrintSchema.safeParse({}).success).toBe(true);
  });

  it('asks the AI only with something to read', () => {
    expect(suggestReferenceSchema.safeParse({}).success).toBe(false);
    expect(suggestReferenceSchema.safeParse({ title: 'Guia' }).success).toBe(true);
  });
});
