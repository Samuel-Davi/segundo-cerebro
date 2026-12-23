/** `YYYY-MM-DD` as `DD/MM/YYYY`, by the text: a calendar date has no instant to convert. */
export function shortDate(date: string): string {
  return date.split('-').reverse().join('/');
}

/** Today's calendar date (`YYYY-MM-DD`) in an IANA time zone; the browser's zone if it is unknown. */
export function todayIn(timeZone?: string): string {
  const format = (zone?: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  try {
    return format(timeZone);
  } catch {
    return format(undefined);
  }
}
