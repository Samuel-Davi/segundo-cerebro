'use client';

import type { LearningFilters } from '@segundo-cerebro/shared';
import { useState } from 'react';
import { Button, Select } from '@/components/ui';
import { useProjects } from '@/features/projects/api';
import { useThemes } from '@/features/themes/api';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { learningFiltersChanged, selectLearningFilters } from '@/lib/store/ui-slice';

const STATUS_OPTIONS = [
  ['PLANNED', 'Quero aplicar'],
  ['APPLIED', 'Aplicado'],
  ['NONE', 'Sem projeto'],
] as const;

export function hasFilters(filters: LearningFilters): boolean {
  return Boolean(filters.theme || filters.project || filters.status);
}

export function Filters() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectLearningFilters);
  const themes = useThemes();
  const projects = useProjects();
  const active = Object.values(filters).filter(Boolean).length;
  // Phone: folded behind one button so the list starts higher. Wider screens always show them.
  const [open, setOpen] = useState(active > 0);

  const change = (key: keyof LearningFilters, value: string) => {
    const next: LearningFilters = { ...filters };
    if (value) (next as Record<string, string>)[key] = value;
    else delete next[key];
    dispatch(learningFiltersChanged(next));
  };

  return (
    <div className="mb-2 sm:mb-4">
      <Button
        aria-expanded={open}
        aria-controls="learning-filters"
        onClick={() => setOpen((value) => !value)}
        className="sm:hidden"
      >
        {active > 0 ? `Filtrar (${active})` : 'Filtrar'}
      </Button>
      <div
        id="learning-filters"
        className={cn(
          'mt-3 grid-cols-2 gap-3 sm:mt-0 sm:grid sm:grid-cols-3',
          open ? 'grid' : 'hidden',
        )}
      >
        <Select
          label="Tema"
          value={filters.theme ?? ''}
          onChange={(e) => change('theme', e.target.value)}
        >
          <option value="">Todos</option>
          {themes.data?.map((theme) => (
            <option key={theme.id} value={theme.id}>
              {theme.name}
            </option>
          ))}
        </Select>
        <Select
          label="Projeto"
          value={filters.project ?? ''}
          onChange={(e) => change('project', e.target.value)}
        >
          <option value="">Todos</option>
          {projects.data?.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </Select>
        <Select
          label="Situação"
          containerClassName="col-span-2 sm:col-span-1"
          value={filters.status ?? ''}
          onChange={(e) => change('status', e.target.value)}
        >
          <option value="">Todas</option>
          {STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
