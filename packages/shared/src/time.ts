export const DEFAULT_TIMEZONE = 'America/Manaus';

/** True when `timeZone` is a valid IANA zone name (e.g. `America/Manaus`). */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}
