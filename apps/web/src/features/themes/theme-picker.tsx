'use client';

import { THEME_COLORS } from '@segundo-cerebro/shared';
import { ChoiceChip, InlineCreate, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { useCreateTheme, useThemes } from './api';
import { ThemeDot } from './theme-dot';

/** The part of a form's draft that this picker owns. */
export interface ThemeChoice {
  themeIds: string[];
  newTheme: string;
}

interface ThemePickerProps {
  value: ThemeChoice;
  onChange: (patch: (current: ThemeChoice) => Partial<ThemeChoice>) => void;
}

export const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

/** A draft can outlive a theme or project: only what the form still shows is sent. */
export const stillThere = (ids: string[], list?: { id: string }[]) =>
  list ? ids.filter((id) => list.some((item) => item.id === id)) : ids;

/** Ticks themes and creates one on the spot, already ticked. */
export function ThemePicker({ value, onChange }: ThemePickerProps) {
  const toast = useToast();
  const themes = useThemes();
  const create = useCreateTheme();

  const add = async () => {
    const name = value.newTheme.trim();
    if (!name) return;
    try {
      const color = THEME_COLORS[(themes.data?.length ?? 0) % THEME_COLORS.length] ?? 'teal';
      const theme = await create.mutateAsync({ name, color });
      onChange(({ themeIds }) => ({
        themeIds: [...new Set([...themeIds, theme.id])],
        newTheme: '',
      }));
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível criar o tema.'));
    }
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-footnote font-medium text-label-secondary">Temas</legend>
      <div className="flex flex-wrap gap-2">
        {themes.data?.map((theme) => (
          <ChoiceChip
            key={theme.id}
            label={theme.name}
            checked={value.themeIds.includes(theme.id)}
            onChange={() => onChange(({ themeIds }) => ({ themeIds: toggle(themeIds, theme.id) }))}
            dot={<ThemeDot color={theme.color} />}
          />
        ))}
      </div>
      <InlineCreate
        label="Novo tema"
        action="Criar tema"
        value={value.newTheme}
        onChange={(newTheme) => onChange(() => ({ newTheme }))}
        onCreate={() => void add()}
        busy={create.isPending}
        maxLength={40}
      />
    </fieldset>
  );
}
