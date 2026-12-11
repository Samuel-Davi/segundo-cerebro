'use client';

import { Skeleton } from '@/components/ui';
import { useLearningStats } from './api';

/** Four plain counters on one line, set like the totals at the foot of a ledger. */
export function StatsRow() {
  const { data } = useLearningStats();
  const items = [
    { label: 'aprendizados', value: data?.total },
    { label: 'aplicados', value: data?.applied },
    { label: 'aplicado', value: data ? `${data.appliedPercent}%` : undefined },
    { label: 'nesta semana', value: data?.thisWeek },
  ];
  return (
    <div
      role="group"
      aria-label="Contadores"
      className="mb-4 grid grid-cols-2 gap-x-6 gap-y-2 border-y border-rule py-3 sm:flex sm:gap-x-10"
    >
      {items.map(({ label, value }) => (
        <dl key={label} className="flex flex-col-reverse">
          <dt className="text-footnote text-label-secondary">{label}</dt>
          <dd className="font-serif text-title font-semibold tabular-nums">
            {value ?? <Skeleton className="h-7 w-10" />}
          </dd>
        </dl>
      ))}
    </div>
  );
}
