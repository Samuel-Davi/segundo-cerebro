import type { Project, ProjectDetail, SourceKind } from '@segundo-cerebro/shared';
import { toLocalDate } from '../learnings/learnings.mapper';

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  url: string | null;
  pinned: boolean;
  createdAt: Date;
  learnings: { status: 'PLANNED' | 'APPLIED' }[];
}

interface ProjectDetailRow extends ProjectRow {
  learnings: {
    status: 'PLANNED' | 'APPLIED';
    appliedAt: Date | null;
    createdAt: Date;
    learning: {
      id: string;
      number: number;
      idea: string;
      sourceKind: SourceKind;
      sourceTitle: string | null;
    };
  }[];
}

/** Database row (with its links' statuses) → public `Project`. */
export function toProject(row: ProjectRow): Project {
  const count = (status: 'PLANNED' | 'APPLIED') =>
    row.learnings.filter((link) => link.status === status).length;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    url: row.url,
    pinned: row.pinned,
    plannedCount: count('PLANNED'),
    appliedCount: count('APPLIED'),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Planned first (newest link first), then applied (newest stamp first). */
export function toProjectDetail(row: ProjectDetailRow): ProjectDetail {
  const byNewest = (a: Date, b: Date) => b.getTime() - a.getTime();
  const planned = row.learnings
    .filter((link) => link.status === 'PLANNED')
    .sort((a, b) => byNewest(a.createdAt, b.createdAt));
  const applied = row.learnings
    .filter((link) => link.status === 'APPLIED')
    .sort(
      (a, b) =>
        byNewest(a.appliedAt ?? a.createdAt, b.appliedAt ?? b.createdAt) ||
        byNewest(a.createdAt, b.createdAt),
    );
  return {
    ...toProject(row),
    items: [...planned, ...applied].map((link) => ({
      status: link.status,
      appliedAt: link.appliedAt ? toLocalDate(link.appliedAt) : null,
      learning: link.learning,
    })),
  };
}
