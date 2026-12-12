import type { Reference, ReferenceKind, ThemeColor } from '@segundo-cerebro/shared';

export interface ReferenceRow {
  id: string;
  url: string | null;
  kind: ReferenceKind;
  title: string | null;
  whyKeep: string | null;
  createdAt: Date;
  updatedAt: Date;
  themes: { theme: { id: string; name: string; color: string } }[];
}

/** Database row → public `Reference`; themes by name (pt-BR). */
export function toReference(row: ReferenceRow): Reference {
  return {
    id: row.id,
    url: row.url,
    kind: row.kind,
    title: row.title,
    whyKeep: row.whyKeep,
    themes: row.themes
      .map(({ theme }) => ({ id: theme.id, name: theme.name, color: theme.color as ThemeColor }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
