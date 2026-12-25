const DAY_MS = 86_400_000;

/** Creating one costs far more than using it, and a list asks for the same zone per item. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Wall clock of `instant` in `timeZone`, expressed as if it were UTC (milliseconds dropped). */
function wallClock(timeZone: string, instant: Date): number {
  const parts = formatterFor(timeZone).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
}

/** Instant of 00:00 in `timeZone` for the date given as UTC midnight milliseconds. */
function localMidnight(timeZone: string, day: number): Date {
  const offset = (instant: number) => wallClock(timeZone, new Date(instant)) - instant;
  // Second pass: the offset at the real instant can differ from the first guess (DST).
  return new Date(day - offset(day - offset(day)));
}

/** Today's date (`YYYY-MM-DD`) in `timeZone`. */
export function localToday(timeZone: string, now: Date): string {
  return new Date(wallClock(timeZone, now)).toISOString().slice(0, 10);
}

/** Current week in `timeZone`: from Monday 00:00 (inclusive) to the next Monday 00:00 (exclusive). */
export function localWeekRange(timeZone: string, now: Date): { start: Date; end: Date } {
  const today = new Date(localToday(timeZone, now));
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY_MS;
  return {
    start: localMidnight(timeZone, monday),
    end: localMidnight(timeZone, monday + 7 * DAY_MS),
  };
}
