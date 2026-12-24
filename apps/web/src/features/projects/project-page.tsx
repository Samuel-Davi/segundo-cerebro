'use client';

import {
  attentionText,
  localToday,
  projectAttention,
  type LinkStatus,
  type ProjectDetail,
} from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BackLink, PageHeader } from '@/components/shell/app-shell';
import { DetailSkeleton } from '@/components/shell/detail-skeleton';
import { Button, ConfirmSheet, ErrorState, useToast } from '@/components/ui';
import { CatalogNumber, catalogNumber } from '@/components/ui/catalog-number';
import { Stamp } from '@/components/ui/stamp';
import { useSetLink } from '@/features/learnings/api';
import { InlineNumber, sourceLine } from '@/features/learnings/learning-item';
import { errorMessage, isApiError } from '@/lib/api-client';
import { shortDate } from '@/lib/dates';
import { useFocusLanding } from '@/lib/focus-landing';
import { PROJECT_STAGE_LABEL } from '@/lib/labels';
import { useNow } from '@/lib/now';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import {
  PROJECT_FORM_PANEL,
  learningFiltersChanged,
  panelOpened,
  selectLearningFilters,
} from '@/lib/store/ui-slice';
import { useAttentionZone, useDeleteProject, useProject } from './api';
import { ProjectFormPanel } from './project-form';
import { ProjectSteps } from './project-steps';

export function ProjectPage({ id }: { id: string }) {
  const project = useProject(id);
  if (project.data) return <ProjectBody project={project.data} />;
  if (project.isError) {
    const missing = isApiError(project.error) && project.error.status === 404;
    return (
      <>
        <PageHeader title="Projeto" />
        <ErrorState
          title={missing ? 'Projeto não encontrado' : undefined}
          message={missing ? 'Ele pode ter sido apagado.' : errorMessage(project.error)}
          onRetry={missing ? undefined : () => void project.refetch()}
        />
      </>
    );
  }
  return <ProjectPageSkeleton />;
}

export function ProjectPageSkeleton() {
  return (
    <DetailSkeleton label="Carregando projeto" back={{ href: '/projetos', label: 'Projetos' }} />
  );
}

function deletionWarning(stamps: number): string {
  if (stamps === 0) return 'Os aprendizados continuam; só as ligações somem.';
  const lost = stamps === 1 ? '1 carimbo some junto.' : `${stamps} carimbos somem junto.`;
  return `${lost} Os aprendizados continuam.`;
}

/** "Ativo · Importante · Prazo: 30/12/2026 (vence em 7 dias)". */
function statusLine(project: ProjectDetail, timeZone: string, now: Date): string {
  const parts = [project.stage ? PROJECT_STAGE_LABEL[project.stage] : 'A classificar'];
  if (project.important) parts.push('Importante');
  if (project.dueOn) {
    const attention = projectAttention(project, timeZone, now);
    const urgent = attention.reason === 'OVERDUE' || attention.reason === 'DUE_SOON';
    const text = urgent ? attentionText(attention) : null;
    const note = text ? ` (${text.charAt(0).toLowerCase()}${text.slice(1)})` : '';
    parts.push(`Prazo: ${shortDate(project.dueOn)}${note}`);
  }
  return parts.join(' · ');
}

function ProjectBody({ project }: { project: ProjectDetail }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const toast = useToast();
  const setLink = useSetLink();
  const remove = useDeleteProject();
  const filters = useAppSelector(selectLearningFilters);
  const [confirming, setConfirming] = useState(false);
  /** Stamped on this visit: the line stays where it was touched, with its stamp and a way back. */
  const [stampedHere, setStampedHere] = useState<readonly string[]>([]);
  /** The API lists applied links last; the order seen on arrival keeps a stamped line in place. */
  const [order] = useState(() => project.items.map((item) => item.learning.id));
  const landFocus = useFocusLanding();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);

  const setStatus = async ({ learning }: Item, status: LinkStatus) => {
    const number = catalogNumber(learning.number);
    const applying = status === 'APPLIED';
    try {
      // Before the request: the refreshed list must not move the line for a frame.
      if (applying) setStampedHere((ids) => [...ids, learning.id]);
      await setLink.mutateAsync({
        learningId: learning.id,
        projectId: project.id,
        input: { status },
      });
      if (!applying) setStampedHere((ids) => ids.filter((id) => id !== learning.id));
      toast.success(
        applying ? `${number} aplicado em ${project.name}` : `Carimbo ${number} desfeito`,
      );
    } catch (error) {
      toast.error(
        errorMessage(error, applying ? 'Não foi possível carimbar.' : 'Não foi possível desfazer.'),
      );
    }
    // The line, not its new button: a second Enter must not undo the stamp by accident.
    landFocus(lineId(learning.id));
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(project.id);
      if (filters.project === project.id) {
        dispatch(learningFiltersChanged({ ...filters, project: undefined }));
      }
      router.replace('/projetos');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível apagar.'));
      setConfirming(false);
    }
  };

  const isApplied = (item: Item) =>
    item.status === 'APPLIED' && !stampedHere.includes(item.learning.id);
  const planned = project.items
    .filter((item) => !isApplied(item))
    .sort((a, b) => order.indexOf(a.learning.id) - order.indexOf(b.learning.id));
  const applied = project.items.filter(isApplied);

  return (
    <>
      <BackLink href="/projetos">Projetos</BackLink>
      <PageHeader
        title={project.name}
        actions={
          <>
            <Button icon="edit" onClick={() => dispatch(panelOpened({ type: PROJECT_FORM_PANEL }))}>
              Editar
            </Button>
            <Button variant="danger" icon="trash" onClick={() => setConfirming(true)}>
              Apagar
            </Button>
          </>
        }
      />
      <div className="flex max-w-3xl flex-col gap-10">
        <div className="-mt-4">
          <p className="text-body text-label-secondary tabular-nums">
            {statusLine(project, timeZone, now)}
          </p>
          {project.goal ? (
            <p className="mt-1 max-w-[34rem] text-pretty text-body [overflow-wrap:anywhere]">
              Meta: {project.goal}
            </p>
          ) : null}
          {project.description ? (
            <p className="mt-4 max-w-[34rem] text-pretty text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
              {project.description}
            </p>
          ) : null}
          {project.url ? (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-footnote text-accent-text underline underline-offset-4 [overflow-wrap:anywhere]"
            >
              {project.url}
            </a>
          ) : null}
          {project.pushedAt ? (
            <p className="text-footnote text-label-secondary tabular-nums">
              Último envio ao GitHub: {shortDate(localToday(timeZone, new Date(project.pushedAt)))}
            </p>
          ) : null}
        </div>
        <ProjectSteps project={project} />
        <Items
          title="Quero aplicar"
          empty={
            <>
              Nada esperando. Em{' '}
              <Link href="/aprendizados" className="text-label underline underline-offset-4">
                Aprendizados
              </Link>
              , abra um e ligue a este projeto.
            </>
          }
          items={planned}
          side={(item) =>
            item.status === 'APPLIED' && item.appliedAt ? (
              // On wide screens the stamp takes the button's place, so a double click cannot undo.
              <div className="flex items-center gap-3 sm:flex-row-reverse">
                <Stamp date={item.appliedAt} project={project.name} animate />
                <Button
                  variant="ghost"
                  aria-label={`Desfazer carimbo ${catalogNumber(item.learning.number)}`}
                  onClick={() => void setStatus(item, 'PLANNED')}
                >
                  Desfazer
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                aria-label={`Apliquei ${catalogNumber(item.learning.number)}`}
                loading={setLink.isPending && setLink.variables?.learningId === item.learning.id}
                onClick={() => void setStatus(item, 'APPLIED')}
              >
                Apliquei
              </Button>
            )
          }
        />
        <Items
          title="Aplicado"
          empty="Nenhum carimbo ainda."
          items={applied}
          side={(item) =>
            item.appliedAt ? <Stamp date={item.appliedAt} project={project.name} /> : null
          }
        />
      </div>
      <ConfirmSheet
        open={confirming}
        title={`Apagar ${project.name}?`}
        description={deletionWarning(project.appliedCount)}
        confirmLabel="Apagar"
        loading={remove.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setConfirming(false)}
      />
      <ProjectFormPanel project={project} />
    </>
  );
}

type Item = ProjectDetail['items'][number];

const lineId = (learningId: string) => `linha-${learningId}`;

function Items({
  title,
  empty,
  items,
  side,
}: {
  title: string;
  empty: React.ReactNode;
  items: Item[];
  side: (item: Item) => React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 font-serif text-title font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-body text-label-secondary">{empty}</p>
      ) : (
        <ul className="border-t border-rule">
          {items.map((item) => (
            <li
              key={item.learning.id}
              className="flex flex-col items-start gap-3 border-b border-rule py-3 sm:flex-row sm:items-center sm:gap-6"
            >
              <Link
                id={lineId(item.learning.id)}
                href={`/aprendizados/${item.learning.id}`}
                className="grid w-full min-w-0 flex-1 gap-x-4 gap-y-1 hover:bg-fill md:grid-cols-[5rem_minmax(0,1fr)] md:px-2"
              >
                <CatalogNumber
                  value={item.learning.number}
                  className="hidden text-footnote text-label-secondary md:inline"
                />
                <span className="min-w-0">
                  <span className="block text-footnote text-label-secondary [overflow-wrap:anywhere]">
                    <InlineNumber value={item.learning.number} />
                    {sourceLine(item.learning)}
                  </span>
                  <span className="mt-0.5 line-clamp-3 text-body [overflow-wrap:anywhere]">
                    {item.learning.idea}
                  </span>
                </span>
              </Link>
              {side(item)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
