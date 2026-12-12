'use client';

import { PageHeader } from '@/components/shell/app-shell';
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import {
  LEARNING_FORM_PANEL,
  learningFiltersChanged,
  panelOpened,
  selectLearningFilters,
} from '@/lib/store/ui-slice';
import { useLearnings } from './api';
import { Filters, hasFilters } from './filters';
import { LearningFormPanel } from './learning-form';
import { LearningItem } from './learning-item';
import { StatsRow } from './stats-row';

export function LearningsScreen() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectLearningFilters);
  const learnings = useLearnings(filters);
  const empty = learnings.data?.length === 0 && !hasFilters(filters);
  const register = () => dispatch(panelOpened({ type: LEARNING_FORM_PANEL }));

  return (
    <>
      <PageHeader
        title="Aprendizados"
        actions={
          // On a phone it floats above the tab bar, under the thumb. An empty list has its own invite.
          empty ? undefined : (
            <Button
              variant="primary"
              icon="plus"
              data-fab
              onClick={register}
              className="fixed right-4 bottom-[calc(var(--tabbar-height)+1rem+env(safe-area-inset-bottom))] z-30 shadow-float md:static md:z-auto md:shadow-none"
            >
              Registrar
            </Button>
          )
        }
      />
      <StatsRow />
      <Filters />
      {learnings.data ? (
        learnings.data.length > 0 ? (
          <ul>
            {learnings.data.map((learning) => (
              <LearningItem key={learning.id} learning={learning} />
            ))}
          </ul>
        ) : hasFilters(filters) ? (
          <EmptyState
            icon="book"
            compact
            title="Nada com esses filtros"
            description="Nenhum aprendizado combina com a escolha."
            action={
              <Button onClick={() => dispatch(learningFiltersChanged({}))}>Limpar filtros</Button>
            }
          />
        ) : (
          <EmptyState
            icon="book"
            title="Nenhum aprendizado ainda"
            description="Anote a ideia assim que ela aparecer; a fonte e como aplicar podem esperar."
            action={
              <Button variant="primary" icon="plus" onClick={register}>
                Registrar o primeiro
              </Button>
            }
          />
        )
      ) : learnings.isError ? (
        <ErrorState
          message={errorMessage(learnings.error)}
          onRetry={() => void learnings.refetch()}
        />
      ) : (
        <LoadingRegion label="Carregando aprendizados">
          <Skeleton className="mb-3 h-20" />
          <Skeleton className="mb-3 h-20" />
          <Skeleton className="h-20" />
        </LoadingRegion>
      )}
      <LearningFormPanel />
    </>
  );
}
