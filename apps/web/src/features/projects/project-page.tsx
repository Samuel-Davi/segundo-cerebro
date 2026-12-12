'use client';

import type { ProjectDetail } from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import {
  Button,
  ConfirmSheet,
  ErrorState,
  LoadingRegion,
  Skeleton,
  useToast,
} from '@/components/ui';
import { CatalogNumber } from '@/components/ui/catalog-number';
import { Stamp } from '@/components/ui/stamp';
import { useSetLink } from '@/features/learnings/api';
import { sourceLine } from '@/features/learnings/learning-item';
import { errorMessage, isApiError } from '@/lib/api-client';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import {
  PROJECT_FORM_PANEL,
  learningFiltersChanged,
  panelOpened,
  selectLearningFilters,
} from '@/lib/store/ui-slice';
import { useDeleteProject, useProject } from './api';
import { ProjectFormPanel } from './project-form';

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
  return (
    <LoadingRegion label="Carregando projeto">
      <Skeleton className="mb-4 h-10 w-64" />
      <Skeleton className="h-40 max-w-3xl" />
    </LoadingRegion>
  );
}

function deletionWarning(stamps: number): string {
  if (stamps === 0) return 'Os aprendizados continuam; só as ligações somem.';
  return stamps === 1 ? '1 carimbo some junto.' : `${stamps} carimbos somem junto.`;
}

function ProjectBody({ project }: { project: ProjectDetail }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const toast = useToast();
  const setLink = useSetLink();
  const remove = useDeleteProject();
  const filters = useAppSelector(selectLearningFilters);
  const [confirming, setConfirming] = useState(false);
  /** Stamped a moment ago: only that stamp plays the settle animation. */
  const [justApplied, setJustApplied] = useState<string | null>(null);

  const apply = async (learningId: string) => {
    setJustApplied(learningId);
    try {
      await setLink.mutateAsync({
        learningId,
        projectId: project.id,
        input: { status: 'APPLIED' },
      });
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível carimbar.'));
    }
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

  const planned = project.items.filter((item) => item.status === 'PLANNED');
  const applied = project.items.filter((item) => item.status === 'APPLIED');

  return (
    <>
      <Link
        href="/projetos"
        className="mb-4 inline-flex h-11 items-center text-footnote text-label-secondary hover:text-label"
      >
        ← Projetos
      </Link>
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
        {project.description || project.url ? (
          <div className="-mt-4">
            {project.description ? (
              <p className="max-w-prose text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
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
          </div>
        ) : null}
        <Items
          title="Quero aplicar"
          empty="Nada esperando. Ligue um aprendizado a este projeto na página dele."
          items={planned}
          side={(item) => (
            <Button
              variant="primary"
              aria-label={`Apliquei nº ${String(item.learning.number).padStart(3, '0')}`}
              loading={setLink.isPending && setLink.variables?.learningId === item.learning.id}
              onClick={() => void apply(item.learning.id)}
            >
              Apliquei
            </Button>
          )}
        />
        <Items
          title="Aplicado"
          empty="Nenhum carimbo ainda."
          items={applied}
          side={(item) =>
            item.appliedAt ? (
              <Stamp
                date={item.appliedAt}
                project={project.name}
                animate={justApplied === item.learning.id}
              />
            ) : null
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

function Items({
  title,
  empty,
  items,
  side,
}: {
  title: string;
  empty: string;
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
                href={`/aprendizados/${item.learning.id}`}
                className="grid w-full min-w-0 flex-1 gap-x-4 gap-y-1 hover:bg-fill md:grid-cols-[5rem_minmax(0,1fr)] md:px-2"
              >
                <CatalogNumber
                  value={item.learning.number}
                  className="text-footnote text-label-secondary"
                />
                <span className="min-w-0">
                  <span className="block text-footnote text-label-secondary [overflow-wrap:anywhere]">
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
