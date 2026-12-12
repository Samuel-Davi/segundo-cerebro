import type { Theme } from '@segundo-cerebro/shared';
import { ThemeDot } from './theme-dot';

/** The themes of a list entry, under its text. */
export function ThemeTags({ themes }: { themes: Pick<Theme, 'id' | 'name' | 'color'>[] }) {
  if (themes.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {themes.map((theme) => (
        <li
          key={theme.id}
          className="inline-flex items-center gap-1.5 text-caption text-label-secondary"
        >
          <ThemeDot color={theme.color} />
          {theme.name}
        </li>
      ))}
    </ul>
  );
}
