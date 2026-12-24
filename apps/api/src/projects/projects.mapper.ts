import type {
  Project,
  ProjectDetail,
  ProjectStage,
  ProjectStep,
  SourceKind,
} from '@segundo-cerebro/shared';
import { toLocalDate } from '../learnings/learnings.mapper';

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  url: string | null;
  pinned: boolean;
  createdAt: Date;
  stage: ProjectStage | null;
  goal: string | null;
  dueOn: Date | null;
  important: boolean;
  progressAt: Date | null;
  pushedAt: Date | null;
  /** By position, then creation. */
  steps: StepRow[];
  learnings: { status: 'PLANNED' | 'APPLIED' }[];
}

interface StepRow {
  id: string;
  text: string;
  doneOn: Date | null;
  createdAt: Date;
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

const byNewest = (a: Date, b: Date) => b.getTime() - a.getTime();

const toStep = (step: StepRow): ProjectStep => ({
  id: step.id,
  text: step.text,
  doneOn: step.doneOn ? toLocalDate(step.doneOn) : null,
});

/** Database row (with its steps and its links' statuses) → public `Project`. */
export function toProject(row: ProjectRow): Project {
  const count = (status: 'PLANNED' | 'APPLIED') =>
    row.learnings.filter((link) => link.status === status).length;
  const open = row.steps.filter((step) => !step.doneOn);
  const next = open[0];
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    url: row.url,
    pinned: row.pinned,
    plannedCount: count('PLANNED'),
    appliedCount: count('APPLIED'),
    createdAt: row.createdAt.toISOString(),
    stage: row.stage,
    goal: row.goal,
    dueOn: row.dueOn ? toLocalDate(row.dueOn) : null,
    important: row.important,
    progressAt: row.progressAt?.toISOString() ?? null,
    pushedAt: row.pushedAt?.toISOString() ?? null,
    nextStep: next ? { id: next.id, text: next.text } : null,
    openSteps: open.length,
    doneSteps: row.steps.length - open.length,
  };
}

/** Planned first (newest link first), then applied (newest stamp first). */
export function toProjectDetail(row: ProjectDetailRow): ProjectDetail {
  const open = row.steps.filter((step) => !step.doneOn);
  const done = row.steps
    .filter((step) => step.doneOn)
    .sort(
      (a, b) =>
        byNewest(a.doneOn ?? a.createdAt, b.doneOn ?? b.createdAt) ||
        byNewest(a.createdAt, b.createdAt),
    );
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
    steps: [...open, ...done].map(toStep),
    items: [...planned, ...applied].map((link) => ({
      status: link.status,
      appliedAt: link.appliedAt ? toLocalDate(link.appliedAt) : null,
      learning: link.learning,
    })),
  };
}
