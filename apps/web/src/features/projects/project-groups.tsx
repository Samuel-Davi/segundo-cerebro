'use client';

import {
  attentionText,
  projectAttention,
  sortByAttention,
  type AttentionReason,
  type Project,
  type ProjectStage,
} from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { useFocusLanding } from '@/lib/focus-landing';
import { PROJECT_STAGE_LABEL } from '@/lib/labels';
import { useNow } from '@/lib/now';
import { useAttentionZone, useUpdateProject } from './api';

const GROUP_TITLE: Record<ProjectStage, string> = {
  ACTIVE: 'Ativos',
  PAUSED: 'Pausados',
  DONE: 'Concluídos',
};
const STAGES: ProjectStage[] = ['ACTIVE', 'PAUSED', 'DONE'];
/** More active projects than this and the screen suggests finishing some. */
const SUGGESTED_ACTIVE = 3;

const REASON_COLOR: Partial<Record<AttentionReason, string>> = {
  OVERDUE: 'text-danger',
  DUE_SOON: 'text-warning',
};

const rowId = (id: string) => `projeto-${id}`;

/** The projects still to classify, then the active ones by urgency, the paused and the done. */
export function ProjectGroups({ projects }: { projects: Project[] }) {
  const toast = useToast();
  const update = useUpdateProject();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);
  const landFocus = useFocusLanding();
  /** Projects with a classification on the way. */
  const [saving, setSaving] = useState<readonly string[]>([]);
  /** Just classified, until the list shows it in its new group; `following` says who is next. */
  const arrival = useRef<{ id: string; following: string[] } | null>(null);
  const [, render] = useReducer((count: number) => count + 1, 0);

  const unclassified = projects.filter((project) => !project.stage);

  useEffect(() => {
    if (!arrival.current) return;
    const { id, following } = arrival.current;
    const waiting = unclassified.map((project) => project.id);
    if (waiting.includes(id)) return;
    arrival.current = null;
    // The old row is gone: focus is on <body>, unless the person has moved on.
    if (document.activeElement !== document.body) return;
    landFocus(...[...following.filter((other) => waiting.includes(other)), id].map(rowId));
  });

  const classify = async ({ id, name }: Project, stage: ProjectStage) => {
    const ids = unclassified.map((project) => project.id);
    setSaving((current) => [...current, id]);
    try {
      await update.mutateAsync({ id, input: { stage } });
      toast.success(`${name} agora está em ${GROUP_TITLE[stage]}.`);
      const index = ids.indexOf(id);
      arrival.current = { id, following: [...ids.slice(index + 1), ...ids.slice(0, index)] };
      render();
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível mudar a situação.'));
    }
    setSaving((current) => current.filter((other) => other !== id));
  };

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      {unclassified.length > 0 ? (
        <Group title="A classificar" count={unclassified.length}>
          {unclassified.map((project) => (
            <UnclassifiedRow
              key={project.id}
              project={project}
              saving={saving.includes(project.id)}
              onClassify={(stage) => void classify(project, stage)}
            />
          ))}
        </Group>
      ) : null}
      {STAGES.map((stage) => {
        const inStage = projects.filter((project) => project.stage === stage);
        if (inStage.length === 0) return null;
        const active = stage === 'ACTIVE';
        return (
          <Group
            key={stage}
            title={GROUP_TITLE[stage]}
            count={inStage.length}
            note={
              active && inStage.length > SUGGESTED_ACTIVE
                ? `${inStage.length} ativos. Com até ${SUGGESTED_ACTIVE}, fica mais fácil terminar.`
                : null
            }
          >
            {(active ? sortByAttention(inStage, timeZone, now) : inStage).map((project) => (
              <ProjectRow key={project.id} project={project} timeZone={timeZone} now={now} />
            ))}
          </Group>
        );
      })}
    </div>
  );
}

function Group({
  title,
  count,
  note,
  children,
}: {
  title: string;
  count: number;
  note?: string | null;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 font-serif text-title font-semibold">
        {title} ({count})
      </h2>
      {note ? <p className="mb-3 text-footnote text-label-secondary">{note}</p> : null}
      <ul className="border-t border-rule">{children}</ul>
    </section>
  );
}

function RowLink({ project, children }: { project: Project; children?: ReactNode }) {
  return (
    <Link
      id={rowId(project.id)}
      href={`/projetos/${project.id}`}
      className="flex min-w-0 flex-1 flex-col gap-1 py-4 hover:bg-fill md:px-2"
    >
      <span className="font-serif text-title font-semibold [overflow-wrap:anywhere]">
        {project.name}
      </span>
      {children}
    </Link>
  );
}

function UnclassifiedRow({
  project,
  saving,
  onClassify,
}: {
  project: Project;
  saving: boolean;
  onClassify: (stage: ProjectStage) => void;
}) {
  return (
    <li className="flex flex-col border-b border-rule sm:flex-row sm:items-center sm:gap-4">
      <RowLink project={project}>
        {project.description ? (
          <span className="line-clamp-2 text-body text-label-secondary [overflow-wrap:anywhere]">
            {project.description}
          </span>
        ) : null}
      </RowLink>
      <div className="flex flex-wrap gap-2 pb-3 sm:pb-0">
        {STAGES.map((stage) => (
          <Button
            key={stage}
            aria-label={`Marcar ${project.name} como ${PROJECT_STAGE_LABEL[stage]}`}
            // Not `disabled`: that would drop keyboard focus, and a failure must leave it here.
            aria-disabled={saving || undefined}
            aria-busy={saving || undefined}
            className="aria-disabled:opacity-50"
            onClick={(event) => {
              // The second half of a double click may fall on the row that has just moved up.
              if (!saving && event.detail < 2) onClassify(stage);
            }}
          >
            {PROJECT_STAGE_LABEL[stage]}
          </Button>
        ))}
      </div>
    </li>
  );
}

function projectCounts(project: Pick<Project, 'plannedCount' | 'appliedCount'>): string {
  const { plannedCount, appliedCount } = project;
  return `${plannedCount} para aplicar · ${appliedCount} ${appliedCount === 1 ? 'aplicado' : 'aplicados'}`;
}

function stepCounts({ openSteps, doneSteps }: Project): string | null {
  const total = openSteps + doneSteps;
  if (total === 0) return null;
  return `${doneSteps} de ${total} ${total === 1 ? 'passo feito' : 'passos feitos'}`;
}

function ProjectRow({ project, timeZone, now }: { project: Project; timeZone: string; now: Date }) {
  const toast = useToast();
  const update = useUpdateProject();
  const { id, name, pinned, stage, nextStep } = project;
  const active = stage === 'ACTIVE';
  const attention = projectAttention(project, timeZone, now);
  const reason = attentionText(attention);
  const counts = [active ? stepCounts(project) : null, projectCounts(project)];

  const togglePin = async () => {
    if (update.isPending) return;
    try {
      await update.mutateAsync({ id, input: { pinned: !pinned } });
      toast.success(pinned ? `${name} não está mais fixado.` : `${name} fixado.`);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível fixar.'));
    }
  };

  return (
    <li className="flex items-center gap-2 border-b border-rule">
      <RowLink project={project}>
        {reason ? (
          <span
            className={cn(
              'text-footnote font-medium tabular-nums',
              REASON_COLOR[attention.reason] ?? 'text-label-secondary',
            )}
          >
            {reason}
          </span>
        ) : null}
        {active ? (
          <span className="line-clamp-2 text-body [overflow-wrap:anywhere]">
            {nextStep ? `Próximo: ${nextStep.text}` : 'Sem próximo passo'}
          </span>
        ) : null}
        <span className="text-footnote text-label-secondary tabular-nums">
          {counts.filter(Boolean).join(' · ')}
        </span>
      </RowLink>
      <IconButton
        icon="pin"
        label={pinned ? `Desafixar ${name}` : `Fixar ${name}`}
        className={pinned ? 'text-label [&_svg]:fill-current' : undefined}
        onClick={() => void togglePin()}
      />
    </li>
  );
}
