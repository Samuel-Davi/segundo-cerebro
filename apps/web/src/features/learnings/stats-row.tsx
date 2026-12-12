'use client';

import { Skeleton } from '@/components/ui';
import { useLearningStats } from './api';

/** Four plain counters on one line, set like the totals at the foot of a ledger. */
export function StatsRow() {
  const { data } = useLearningStats();
  const items = [
    { label: data?.total === 1 ? 'aprendizado' : 'aprendizados', value: data?.total },
    { label: data?.applied === 1 ? 'aplicado' : 'aplicados', value: data?.applied },
    { label: 'aplicado', value: data ? `${data.appliedPercent}%` : undefined },
    { label: 'nesta semana', value: data?.thisWeek },
  ];
  return (
    <div
      role="group"
      aria-label="Contadores"
      className="mb-4 flex justify-between gap-x-3 border-y border-rule py-3 sm:justify-start sm:gap-x-10"
    >
      {items.map(({ label, value }) => (
        <dl key={label} className="flex flex-col-reverse">
          <dt className="text-caption text-label-secondary sm:text-footnote">{label}</dt>
          <dd className="font-serif text-title font-semibold tabular-nums">
            {value ?? <Skeleton className="h-7 w-10" />}
          </dd>
        </dl>
      ))}
    </div>
  );
}
