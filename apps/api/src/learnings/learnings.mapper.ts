import type { Learning, LinkStatus, SourceKind, ThemeColor } from '@segundo-cerebro/shared';

/** `@db.Date` column → `YYYY-MM-DD` (Prisma reads it as UTC midnight). */
export function toLocalDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` → value for a `@db.Date` column. */
export function fromLocalDate(date: string): Date {
  return new Date(date);
}

export interface LearningRow {
  id: string;
  number: number;
  sourceKind: SourceKind;
  sourceTitle: string | null;
  idea: string;
  howToApply: string | null;
  createdAt: Date;
  updatedAt: Date;
  themes: { theme: { id: string; name: string; color: string } }[];
  projects: {
    projectId: string;
    status: LinkStatus;
    appliedAt: Date | null;
    project: { name: string };
  }[];
}

const byName = (a: string, b: string) => a.localeCompare(b, 'pt-BR');

/** Database row → public `Learning`; themes and projects by name (pt-BR). */
export function toLearning(row: LearningRow): Learning {
  return {
    id: row.id,
    number: row.number,
    sourceKind: row.sourceKind,
    sourceTitle: row.sourceTitle,
    idea: row.idea,
    howToApply: row.howToApply,
    themes: row.themes
      .map(({ theme }) => ({ id: theme.id, name: theme.name, color: theme.color as ThemeColor }))
      .sort((a, b) => byName(a.name, b.name)),
    projects: row.projects
      .map((link) => ({
        projectId: link.projectId,
        projectName: link.project.name,
        status: link.status,
        appliedAt: link.appliedAt ? toLocalDate(link.appliedAt) : null,
      }))
      .sort((a, b) => byName(a.projectName, b.projectName)),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
