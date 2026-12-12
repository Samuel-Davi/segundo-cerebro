import type { LinkStatus, SourceKind, ThemeColor } from '@segundo-cerebro/shared';

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  CLASS: 'Aula',
  COURSE: 'Curso',
  BOOK: 'Livro',
  TALK: 'Palestra',
  ARTICLE: 'Artigo',
  OTHER: 'Outro',
};

export const LINK_STATUS_LABEL: Record<LinkStatus, string> = {
  PLANNED: 'quero aplicar',
  APPLIED: 'aplicado',
};

export const THEME_COLOR_LABEL: Record<ThemeColor, string> = {
  indigo: 'Índigo',
  blue: 'Azul',
  teal: 'Verde-azulado',
  green: 'Verde',
  amber: 'Âmbar',
  orange: 'Laranja',
  rose: 'Rosa',
  violet: 'Violeta',
};
