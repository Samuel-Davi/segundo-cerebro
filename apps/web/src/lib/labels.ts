import type { LinkStatus, SourceKind } from '@segundo-cerebro/shared';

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
