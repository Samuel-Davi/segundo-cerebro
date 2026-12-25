import type { Project } from './schemas/project';
import { localToday } from './week';

/** In order of urgency. */
const ATTENTION_REASONS = ['OVERDUE', 'DUE_SOON', 'IMPORTANT', 'STALE', 'NONE'] as const;
export type AttentionReason = (typeof ATTENTION_REASONS)[number];

export interface Attention {
  reason: AttentionReason;
  /** Days overdue, until the due date or without news; 0 for the other reasons. */
  days: number;
}

const DUE_SOON_DAYS = 7;
/** Stale means more than this many days without progress or a push. */
export const STALE_DAYS = 10;

type AttentionInput = Pick<Project, 'stage' | 'dueOn' | 'important' | 'progressAt' | 'pushedAt'>;

/** Days from one `YYYY-MM-DD` date to another. */
export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** Why an active project deserves attention now: the first reason that applies. */
export function projectAttention(project: AttentionInput, timeZone: string, now: Date): Attention {
  const none: Attention = { reason: 'NONE', days: 0 };
  if (project.stage !== 'ACTIVE') return none;

  const today = localToday(timeZone, now);
  if (project.dueOn) {
    const left = daysBetween(today, project.dueOn);
    if (left < 0) return { reason: 'OVERDUE', days: -left };
    if (left <= DUE_SOON_DAYS) return { reason: 'DUE_SOON', days: left };
  }
  if (project.important) return { reason: 'IMPORTANT', days: 0 };
  const news = [project.progressAt, project.pushedAt].flatMap((at) => (at ? [Date.parse(at)] : []));
  if (news.length > 0) {
    const idle = daysBetween(localToday(timeZone, new Date(Math.max(...news))), today);
    if (idle > STALE_DAYS) return { reason: 'STALE', days: idle };
  }
  return none;
}

/**
 * Most urgent first. Among dated reasons the oldest due date wins, then importance.
 * Ties keep the given order (pinned, position and name, as the API lists them).
 */
export function sortByAttention<T extends AttentionInput>(
  projects: T[],
  timeZone: string,
  now: Date,
): T[] {
  return projects
    .map((project) => {
      const { reason } = projectAttention(project, timeZone, now);
      const dated = reason === 'OVERDUE' || reason === 'DUE_SOON';
      return {
        project,
        rank: ATTENTION_REASONS.indexOf(reason),
        due: dated ? (project.dueOn ?? '') : '',
        important: dated && project.important,
      };
    })
    .sort(
      (a, b) =>
        a.rank - b.rank || a.due.localeCompare(b.due) || Number(b.important) - Number(a.important),
    )
    .map(({ project }) => project);
}

/** The reason in words, or null when there is none. */
export function attentionText({ reason, days }: Attention): string | null {
  const count = days === 1 ? '1 dia' : `${days} dias`;
  switch (reason) {
    case 'OVERDUE':
      return `Venceu há ${count}`;
    case 'DUE_SOON':
      return days === 0 ? 'Vence hoje' : days === 1 ? 'Vence amanhã' : `Vence em ${count}`;
    case 'IMPORTANT':
      return 'Importante';
    case 'STALE':
      return `Sem novidade há ${count}`;
    case 'NONE':
      return null;
  }
}
