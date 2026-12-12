'use client';

import type { ReferenceKind } from '@segundo-cerebro/shared';
import { REFERENCE_KINDS } from '@segundo-cerebro/shared';
import { Input, Select } from '@/components/ui';
import { useThemes } from '@/features/themes/api';
import { REFERENCE_KIND_LABEL } from '@/lib/labels';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { gardenFiltersChanged, selectGardenFilters } from '@/lib/store/ui-slice';

export function GardenFiltersBar() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectGardenFilters);
  const themes = useThemes();

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
      <Input
        label="Buscar"
        type="search"
        containerClassName="col-span-2 sm:col-span-1"
        value={filters.text ?? ''}
        onChange={(e) => dispatch(gardenFiltersChanged({ ...filters, text: e.target.value }))}
      />
      <Select
        label="Tema"
        value={filters.theme ?? ''}
        onChange={(e) =>
          dispatch(gardenFiltersChanged({ ...filters, theme: e.target.value || undefined }))
        }
      >
        <option value="">Todos</option>
        {themes.data?.map((theme) => (
          <option key={theme.id} value={theme.id}>
            {theme.name}
          </option>
        ))}
      </Select>
      <Select
        label="Tipo"
        value={filters.kind ?? ''}
        onChange={(e) =>
          dispatch(
            gardenFiltersChanged({
              ...filters,
              kind: (e.target.value || undefined) as ReferenceKind | undefined, // options below
            }),
          )
        }
      >
        <option value="">Todos</option>
        {REFERENCE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {REFERENCE_KIND_LABEL[kind]}
          </option>
        ))}
      </Select>
    </div>
  );
}
