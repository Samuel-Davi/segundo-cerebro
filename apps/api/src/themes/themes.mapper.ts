import type { Theme, ThemeColor } from '@segundo-cerebro/shared';

/** Database row → public `Theme`. The color was validated against the palette on write. */
export function toTheme(row: { id: string; name: string; color: string; createdAt: Date }): Theme {
  return {
    id: row.id,
    name: row.name,
    color: row.color as ThemeColor,
    createdAt: row.createdAt.toISOString(),
  };
}
