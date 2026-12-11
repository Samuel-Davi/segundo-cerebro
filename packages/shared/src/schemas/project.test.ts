import { describe, expect, it } from 'vitest';
import { normalizeName } from './common';
import { createProjectSchema, updateProjectSchema } from './project';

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

  it('normalizes names for uniqueness', () => {
    expect(normalizeName(' Routinely ')).toBe(normalizeName('routinely'));
  });
});
