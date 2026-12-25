import type {
  LinkStatus,
  OpportunityGroup,
  OpportunityKind,
  OpportunityStage,
  ProjectStage,
  ReferenceKind,
  SourceKind,
  ThemeColor,
} from '@segundo-cerebro/shared';

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  CLASS: 'Aula',
  COURSE: 'Curso',
  BOOK: 'Livro',
  TALK: 'Palestra',
  ARTICLE: 'Artigo',
  OTHER: 'Outro',
};

export const REFERENCE_KIND_LABEL: Record<ReferenceKind, string> = {
  ARTICLE: 'Artigo',
  VIDEO: 'Vídeo',
  POST: 'Post',
  OTHER: 'Outro',
  PRINT: 'Print',
};

export const LINK_STATUS_LABEL: Record<LinkStatus, string> = {
  PLANNED: 'quero aplicar',
  APPLIED: 'aplicado',
};

export const PROJECT_STAGE_LABEL: Record<ProjectStage, string> = {
  ACTIVE: 'Ativo',
  PAUSED: 'Pausado',
  DONE: 'Concluído',
};

export const OPPORTUNITY_GROUP_LABEL: Record<OpportunityGroup, string> = {
  OFFER: 'Proposta',
  SOON: 'Próximos 7 dias',
  SILENT: 'Sem resposta',
  TO_DECIDE: 'Para decidir',
  WAITING: 'Aguardando',
  CLOSED: 'Encerradas',
};

export const OPPORTUNITY_KIND_LABEL: Record<OpportunityKind, string> = {
  JOB: 'Vaga',
  EXAM: 'Concurso',
};

const OPPORTUNITY_STAGE_LABEL: Record<OpportunityStage, string> = {
  TO_DECIDE: 'Para decidir',
  APPLIED: 'Aplicada',
  INTERVIEW: 'Entrevista',
  OFFER: 'Proposta',
};

export const opportunityStageLabel = (kind: OpportunityKind, stage: OpportunityStage): string =>
  kind === 'EXAM' && stage === 'APPLIED' ? 'Inscrito' : OPPORTUNITY_STAGE_LABEL[stage];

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
