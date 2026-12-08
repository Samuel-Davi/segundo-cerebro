import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMEZONE, isValidTimeZone } from './time';

describe('isValidTimeZone', () => {
  it('accepts IANA zones, including the default', () => {
    expect(isValidTimeZone('America/Manaus')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone(DEFAULT_TIMEZONE)).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isValidTimeZone('Mars/Base')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });
});
