import type { Reference } from '@segundo-cerebro/shared';
import type { GardenFilters } from '@/lib/store/ui-slice';

/** "Índices" and "indices" are the same word when looking for something. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word must appear somewhere: title, link, reason or theme. */
export function searchReferences(references: Reference[], filters: GardenFilters): Reference[] {
  const words = plain(filters.text ?? '')
    .split(/\s+/)
    .filter(Boolean);
  return references.filter((reference) => {
    if (filters.kind && reference.kind !== filters.kind) return false;
    if (filters.theme && !reference.themes.some((theme) => theme.id === filters.theme))
      return false;
    const { title, url, whyKeep, themes } = reference;
    const haystack = plain([title, url, whyKeep, ...themes.map((t) => t.name)].join(' '));
    return words.every((word) => haystack.includes(word));
  });
}

/** "https://www.example.com/a/" → "example.com". */
export function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Without a title, the address itself, minus what every address has. Only a print has neither. */
export function titleOf({ title, url }: Pick<Reference, 'title' | 'url'>): string {
  if (!title && !url) return 'Print sem título';
  return title ?? (url ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}
