import { describe, expect, it } from 'vitest';
import { createThemeSchema, normalizeThemeName, updateThemeSchema } from './theme';
import { updateMeSchema } from './user';

describe('theme and user schemas', () => {
  it('trims and validates theme names and colors', () => {
    expect(createThemeSchema.parse({ name: '  Leitura  ', color: 'teal' })).toEqual({
      name: 'Leitura',
      color: 'teal',
    });
    expect(createThemeSchema.safeParse({ name: '   ', color: 'teal' }).success).toBe(false);
    expect(createThemeSchema.safeParse({ name: 'x'.repeat(41), color: 'teal' }).success).toBe(
      false,
    );
    expect(createThemeSchema.safeParse({ name: 'Leitura', color: '#ff0000' }).success).toBe(false);
  });

  it('requires at least one field to update a theme', () => {
    expect(updateThemeSchema.safeParse({}).success).toBe(false);
    expect(updateThemeSchema.parse({ color: 'rose' })).toEqual({ color: 'rose' });
  });

  it('normalizes theme names for uniqueness', () => {
    expect(normalizeThemeName('  Álgebra ')).toBe('álgebra');
    expect(normalizeThemeName(' Leitura ')).toBe(normalizeThemeName('leitura'));
  });

  it('validates the timezone on profile updates', () => {
    expect(updateMeSchema.safeParse({ timezone: 'Mars/Base' }).success).toBe(false);
    expect(updateMeSchema.parse({ timezone: 'America/Manaus' })).toEqual({
      timezone: 'America/Manaus',
    });
  });
});
