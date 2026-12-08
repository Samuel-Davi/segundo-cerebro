import type { User } from '@segundo-cerebro/shared';

/** Database row → public `User` (never exposes the password hash). */
export function toUser(row: { id: string; email: string; name: string; timezone: string }): User {
  return { id: row.id, email: row.email, name: row.name, timezone: row.timezone };
}
