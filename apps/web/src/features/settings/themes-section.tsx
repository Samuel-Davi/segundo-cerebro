'use client';

import {
  createThemeSchema,
  THEME_COLORS,
  updateThemeSchema,
  type Theme,
  type ThemeColor,
} from '@segundo-cerebro/shared';
import { useState, type FormEvent } from 'react';
import {
  Button,
  ConfirmSheet,
  ErrorState,
  IconButton,
  Input,
  LoadingRegion,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useCreateTheme, useDeleteTheme, useThemes, useUpdateTheme } from '@/features/themes/api';
import { ThemeDot } from '@/features/themes/theme-dot';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { THEME_COLOR_LABEL } from '@/lib/labels';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import {
  gardenFiltersChanged,
  learningFiltersChanged,
  selectGardenFilters,
  selectLearningFilters,
} from '@/lib/store/ui-slice';
import { Section } from './section';

export function ThemesSection() {
  const themes = useThemes();
  const remove = useDeleteTheme();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectLearningFilters);
  const gardenFilters = useAppSelector(selectGardenFilters);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Theme | null>(null);

  const confirmDelete = async (theme: Theme) => {
    try {
      await remove.mutateAsync(theme.id);
      // A list filtered by a theme that no longer exists would look empty for no reason.
      if (filters.theme === theme.id) {
        dispatch(learningFiltersChanged({ ...filters, theme: undefined }));
      }
      if (gardenFilters.theme === theme.id) {
        dispatch(gardenFiltersChanged({ ...gardenFilters, theme: undefined }));
      }
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível apagar o tema.'));
    }
    setDeleting(null);
  };

  return (
    <Section title="Temas">
      {themes.data ? (
        <>
          {themes.data.length === 0 ? (
            <p className="mb-4 text-body text-label-secondary">
              Nenhum tema ainda. Crie o primeiro para agrupar o que você aprende e guarda.
            </p>
          ) : (
            <ul className="mb-4 border-t border-rule">
              {themes.data.map((theme) => (
                <li key={theme.id} className="border-b border-rule py-1">
                  {editing === theme.id ? (
                    <ThemeEditor theme={theme} onDone={() => setEditing(null)} />
                  ) : (
                    <div className="flex items-center gap-3">
                      <ThemeDot color={theme.color} />
                      <span className="min-w-0 flex-1 text-body [overflow-wrap:anywhere]">
                        {theme.name}
                      </span>
                      <IconButton
                        icon="edit"
                        label={`Editar tema ${theme.name}`}
                        onClick={() => setEditing(theme.id)}
                      />
                      <IconButton
                        icon="trash"
                        label={`Apagar tema ${theme.name}`}
                        onClick={() => setDeleting(theme)}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <NewTheme count={themes.data.length} />
        </>
      ) : themes.isError ? (
        <ErrorState message={errorMessage(themes.error)} onRetry={() => void themes.refetch()} />
      ) : (
        <LoadingRegion label="Carregando temas">
          <Skeleton className="h-24" />
        </LoadingRegion>
      )}
      <ConfirmSheet
        open={deleting !== null}
        title={`Apagar o tema ${deleting?.name ?? ''}?`}
        description="Os aprendizados e as referências continuam; só perdem este tema."
        confirmLabel="Apagar"
        loading={remove.isPending}
        onConfirm={() => {
          if (deleting) void confirmDelete(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
    </Section>
  );
}

function ThemeEditor({ theme, onDone }: { theme: Theme; onDone: () => void }) {
  const update = useUpdateTheme();
  const [name, setName] = useState(theme.name);
  const [color, setColor] = useState<ThemeColor>(theme.color);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = updateThemeSchema.safeParse({ name, color });
    if (!result.success) return setError(result.error.issues[0]?.message);
    setError(undefined);
    try {
      await update.mutateAsync({ id: theme.id, input: result.data });
      onDone();
    } catch (failure) {
      setError(errorMessage(failure, 'Não foi possível salvar o tema.'));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 py-2">
      <Input
        label="Nome do tema"
        autoFocus
        maxLength={40}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={error}
      />
      <fieldset>
        <legend className="mb-1 text-footnote font-medium text-label-secondary">Cor</legend>
        <div className="grid w-max grid-cols-4 sm:grid-cols-8">
          {THEME_COLORS.map((option) => (
            <label
              key={option}
              title={THEME_COLOR_LABEL[option]}
              className={cn(
                'flex size-11 cursor-pointer items-center justify-center rounded-control border border-transparent',
                'has-[:checked]:border-ink has-[:checked]:bg-fill',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]',
              )}
            >
              <input
                type="radio"
                name={`color-${theme.id}`}
                className="sr-only"
                aria-label={THEME_COLOR_LABEL[option]}
                checked={color === option}
                onChange={() => setColor(option)}
              />
              <ThemeDot color={option} className="size-5" />
            </label>
          ))}
        </div>
        <p aria-hidden="true" className="text-footnote text-label-secondary">
          {THEME_COLOR_LABEL[color]}
        </p>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" loading={update.isPending}>
          Salvar tema
        </Button>
      </div>
    </form>
  );
}

function NewTheme({ count }: { count: number }) {
  const create = useCreateTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const color = THEME_COLORS[count % THEME_COLORS.length] ?? 'teal';
    const result = createThemeSchema.safeParse({ name, color });
    if (!result.success) return setError(result.error.issues[0]?.message);
    setError(undefined);
    try {
      await create.mutateAsync(result.data);
      setName('');
    } catch (failure) {
      setError(errorMessage(failure, 'Não foi possível criar o tema.'));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex items-start gap-2">
      <Input
        label="Novo tema"
        containerClassName="min-w-0 flex-1"
        maxLength={40}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={error}
      />
      {/* Label height + gap, so the button lines up with the field even when an error shows. */}
      <Button type="submit" className="mt-6" loading={create.isPending} disabled={!name.trim()}>
        Criar tema
      </Button>
    </form>
  );
}
