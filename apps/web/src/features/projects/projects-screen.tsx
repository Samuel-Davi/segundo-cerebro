'use client';

import type { Project } from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingRegion,
  Skeleton,
  useToast,
} from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch } from '@/lib/store/hooks';
import { PROJECT_FORM_PANEL, panelOpened } from '@/lib/store/ui-slice';
import { useProjects, useUpdateProject } from './api';
import { ArrangeProjects } from './arrange-projects';
import { ProjectFormPanel } from './project-form';

export function projectCounts(project: Pick<Project, 'plannedCount' | 'appliedCount'>): string {
  const { plannedCount, appliedCount } = project;
  return `${plannedCount} para aplicar · ${appliedCount} ${appliedCount === 1 ? 'aplicado' : 'aplicados'}`;
}

export function ProjectsScreen() {
  const dispatch = useAppDispatch();
  const projects = useProjects();
  const [wantsArranging, setArranging] = useState(false);
  const canArrange = (projects.data?.length ?? 0) > 1;
  const arranging = wantsArranging && canArrange;
  const openForm = () => dispatch(panelOpened({ type: PROJECT_FORM_PANEL }));

  return (
    <>
      <PageHeader
        title="Projetos"
        actions={
          <>
            {canArrange ? (
              <Button
                variant={arranging ? 'primary' : 'secondary'}
                onClick={() => setArranging(!arranging)}
              >
                {arranging ? 'Concluir' : 'Mudar ordem'}
              </Button>
            ) : null}
            {arranging ? null : (
              <Button variant="primary" icon="plus" onClick={openForm}>
                Novo projeto
              </Button>
            )}
          </>
        }
      />
      {projects.data ? (
        arranging ? (
          <ArrangeProjects projects={projects.data} onFailed={() => setArranging(false)} />
        ) : projects.data.length > 0 ? (
          <ul className="max-w-3xl border-t border-rule">
            {projects.data.map((project) => (
              <ProjectRow key={project.id} project={project} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon="book"
            title="Nenhum projeto ainda"
            description="Cada projeto ganha uma página com o que você quer aplicar nele e os carimbos do que já aplicou."
            action={
              <Button variant="primary" icon="plus" onClick={openForm}>
                Criar o primeiro
              </Button>
            }
          />
        )
      ) : projects.isError ? (
        <ErrorState
          message={errorMessage(projects.error)}
          onRetry={() => void projects.refetch()}
        />
      ) : (
        <LoadingRegion label="Carregando projetos">
          <Skeleton className="mb-3 h-20 max-w-3xl" />
          <Skeleton className="h-20 max-w-3xl" />
        </LoadingRegion>
      )}
      <ProjectFormPanel />
    </>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const toast = useToast();
  const update = useUpdateProject();
  const { id, name, description, pinned } = project;

  const togglePin = async () => {
    if (update.isPending) return;
    try {
      await update.mutateAsync({ id, input: { pinned: !pinned } });
      toast.success(pinned ? `${name} não está mais fixado.` : `${name} fixado no topo.`);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível fixar.'));
    }
  };

  return (
    <li className="flex items-center gap-2 border-b border-rule">
      <Link
        href={`/projetos/${id}`}
        className="flex min-w-0 flex-1 flex-col gap-1 py-4 hover:bg-fill md:px-2"
      >
        <span className="font-serif text-title font-semibold [overflow-wrap:anywhere]">{name}</span>
        {description ? (
          <span className="line-clamp-2 text-body text-label-secondary [overflow-wrap:anywhere]">
            {description}
          </span>
        ) : null}
        <span className="text-footnote text-label-secondary tabular-nums">
          {projectCounts(project)}
        </span>
      </Link>
      <IconButton
        icon="pin"
        label={pinned ? `Desafixar ${name}` : `Fixar ${name} no topo`}
        className={pinned ? 'text-label [&_svg]:fill-current' : undefined}
        onClick={() => void togglePin()}
      />
    </li>
  );
}
