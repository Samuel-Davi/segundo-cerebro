'use client';

import type { Project } from '@segundo-cerebro/shared';
import Link from 'next/link';
import { PageHeader } from '@/components/shell/app-shell';
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch } from '@/lib/store/hooks';
import { PROJECT_FORM_PANEL, panelOpened } from '@/lib/store/ui-slice';
import { useProjects } from './api';
import { ProjectFormPanel } from './project-form';

export function projectCounts(project: Pick<Project, 'plannedCount' | 'appliedCount'>): string {
  const { plannedCount, appliedCount } = project;
  return `${plannedCount} para aplicar · ${appliedCount} ${appliedCount === 1 ? 'aplicado' : 'aplicados'}`;
}

export function ProjectsScreen() {
  const dispatch = useAppDispatch();
  const projects = useProjects();
  const openForm = () => dispatch(panelOpened({ type: PROJECT_FORM_PANEL }));

  return (
    <>
      <PageHeader
        title="Projetos"
        actions={
          <Button variant="primary" icon="plus" onClick={openForm}>
            Novo projeto
          </Button>
        }
      />
      {projects.data ? (
        projects.data.length > 0 ? (
          <ul className="max-w-3xl border-t border-rule">
            {projects.data.map((project) => (
              <li key={project.id} className="border-b border-rule">
                <Link
                  href={`/projetos/${project.id}`}
                  className="flex flex-col gap-1 py-4 hover:bg-fill md:px-2"
                >
                  <span className="font-serif text-title font-semibold [overflow-wrap:anywhere]">
                    {project.name}
                  </span>
                  {project.description ? (
                    <span className="line-clamp-2 text-body text-label-secondary [overflow-wrap:anywhere]">
                      {project.description}
                    </span>
                  ) : null}
                  <span className="text-footnote text-label-secondary tabular-nums">
                    {projectCounts(project)}
                  </span>
                </Link>
              </li>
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
