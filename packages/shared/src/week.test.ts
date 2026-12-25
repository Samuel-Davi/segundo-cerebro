import { describe, expect, it } from 'vitest';
import { localToday, localWeekRange } from './week';

// America/Manaus = UTC-4, no daylight saving time.
describe('local dates', () => {
  it('uses the date in the user time zone, not the UTC one', () => {
    expect(localToday('America/Manaus', new Date('2026-12-12T03:30:00Z'))).toBe('2026-12-11');
  });

  it('keeps each zone apart, and refuses an unknown one every time', () => {
    const instant = new Date('2026-12-12T03:30:00Z');
    expect(localToday('UTC', instant)).toBe('2026-12-12');
    expect(localToday('America/Manaus', instant)).toBe('2026-12-11');
    expect(localToday('UTC', instant)).toBe('2026-12-12');
    for (let i = 0; i < 2; i += 1) {
      expect(() => localToday('Not/AZone', instant)).toThrow(RangeError);
    }
  });

  it('keeps Sunday night inside the week that started on Monday', () => {
    const week = localWeekRange('America/Manaus', new Date('2026-12-13T23:00:00-04:00'));
    expect(week.start.toISOString()).toBe('2026-12-07T04:00:00.000Z');
    expect(week.end.toISOString()).toBe('2026-12-14T04:00:00.000Z');
  });

  it('starts a new week on Monday 00:00 local', () => {
    const week = localWeekRange('America/Manaus', new Date('2026-12-14T00:30:00-04:00'));
    expect(week.start.toISOString()).toBe('2026-12-14T04:00:00.000Z');
  });

  it('uses each boundary offset when daylight saving changes during the week', () => {
    const week = localWeekRange('America/New_York', new Date('2026-03-04T12:00:00Z'));
    expect(week.start.toISOString()).toBe('2026-03-02T05:00:00.000Z');
    expect(week.end.toISOString()).toBe('2026-03-09T04:00:00.000Z');
  });
});
