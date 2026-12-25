'use client';

import type { OpportunityKind } from '@segundo-cerebro/shared';
import { useState } from 'react';
import { PageHeader } from '@/components/shell/app-shell';
import { EmptyState, ErrorState, LoadingRegion, SegmentedControl, Skeleton } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useOpportunities } from './api';
import { OpportunityGroups } from './opportunity-groups';

const FILTERS: { value: OpportunityKind | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'JOB', label: 'Vagas' },
  { value: 'EXAM', label: 'Concursos' },
];

export function OpportunitiesScreen() {
  const opportunities = useOpportunities();
  const [filter, setFilter] = useState<OpportunityKind | 'ALL'>('ALL');
  const all = opportunities.data ?? [];
  const bothKinds = new Set(all.map((item) => item.kind)).size > 1;
  const shown = bothKinds && filter !== 'ALL' ? all.filter((item) => item.kind === filter) : all;

  return (
    <>
      <PageHeader title="Vagas" />
      {opportunities.data ? (
        all.length > 0 ? (
          <>
            {bothKinds ? (
              <SegmentedControl
                label="Mostrar"
                options={FILTERS}
                value={filter}
                onChange={setFilter}
                className="mb-8"
              />
            ) : null}
            <OpportunityGroups opportunities={shown} />
          </>
        ) : (
          <EmptyState
            icon="clipboard"
            title="Nenhuma vaga ainda"
            description="Aqui ficam as vagas e os concursos, com o que tem data marcada, quem não respondeu e o que falta decidir."
          />
        )
      ) : opportunities.isError ? (
        <ErrorState
          message={errorMessage(opportunities.error)}
          onRetry={() => void opportunities.refetch()}
        />
      ) : (
        <LoadingRegion label="Carregando vagas">
          <Skeleton className="mb-3 h-20 max-w-3xl" />
          <Skeleton className="h-20 max-w-3xl" />
        </LoadingRegion>
      )}
    </>
  );
}
