'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch } from '@/lib/store/hooks';
import { PROJECT_FORM_PANEL, panelOpened } from '@/lib/store/ui-slice';
import { useProjects } from './api';
import { ArrangeProjects } from './arrange-projects';
import { ProjectFormPanel } from './project-form';
import { ProjectGroups } from './project-groups';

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
          <ProjectGroups projects={projects.data} />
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
