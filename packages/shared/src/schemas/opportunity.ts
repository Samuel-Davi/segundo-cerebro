import { z } from 'zod';
import { idSchema, isoDateTimeSchema, webUrlSchema } from './common';
import { localDateSchema } from './learning';

export const OPPORTUNITY_KINDS = ['JOB', 'EXAM'] as const;
export type OpportunityKind = (typeof OPPORTUNITY_KINDS)[number];

export const OPPORTUNITY_STAGES = ['TO_DECIDE', 'APPLIED', 'INTERVIEW', 'OFFER'] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export const OPPORTUNITY_OUTCOMES = [
  'NOT_INTERESTED',
  'NO_REPLY',
  'REJECTED',
  'ACCEPTED',
  'PASSED',
  'FAILED',
  'WITHDRAWN',
] as const;
export type OpportunityOutcome = (typeof OPPORTUNITY_OUTCOMES)[number];

const organizationSchema = z
  .string()
  .trim()
  .min(1, 'Informe a empresa ou o órgão')
  .max(120, 'Máximo de 120 caracteres');
const titleSchema = z
  .string()
  .trim()
  .min(1, 'Informe o cargo')
  .max(200, 'Máximo de 200 caracteres');
const urlSchema = webUrlSchema.max(2000, 'Máximo de 2000 caracteres');
const placeSchema = z
  .string()
  .trim()
  .min(1, 'Informe o local')
  .max(120, 'Máximo de 120 caracteres');
const sourceSchema = z
  .string()
  .trim()
  .min(1, 'Informe a origem')
  .max(60, 'Máximo de 60 caracteres');
const notesSchema = z
  .string()
  .trim()
  .min(1, 'Escreva a anotação')
  .max(1000, 'Máximo de 1000 caracteres');
/** Local time of the interview or exam. */
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida');

const fieldsSchema = z.object({
  kind: z.enum(OPPORTUNITY_KINDS),
  organization: organizationSchema,
  title: titleSchema,
  url: urlSchema.optional(),
  place: placeSchema.optional(),
  source: sourceSchema.optional(),
  notes: notesSchema.optional(),
  closesOn: localDateSchema.optional(),
  eventOn: localDateSchema.optional(),
  eventTime: timeSchema.optional(),
  stage: z.enum(['TO_DECIDE', 'APPLIED']).default('TO_DECIDE'),
  appliedOn: localDateSchema.optional(),
});

export const createOpportunitySchema = fieldsSchema.refine(
  (value) => !value.eventTime || value.eventOn !== undefined,
  { message: 'Informe a data para usar a hora', path: ['eventTime'] },
);
export type CreateOpportunityInput = z.input<typeof createOpportunitySchema>;

/**
 * `null` clears the optional fields, and `outcome: null` reopens. Only shapes are checked here:
 * whether a stage or outcome fits the kind is up to the API (`stagesFor`, `outcomesFor`).
 */
export const updateOpportunitySchema = fieldsSchema
  .omit({ kind: true })
  .extend({
    url: urlSchema.nullable(),
    place: placeSchema.nullable(),
    source: sourceSchema.nullable(),
    notes: notesSchema.nullable(),
    closesOn: localDateSchema.nullable(),
    eventOn: localDateSchema.nullable(),
    eventTime: timeSchema.nullable(),
    stage: z.enum(OPPORTUNITY_STAGES),
    outcome: z.enum(OPPORTUNITY_OUTCOMES).nullable(),
    replied: z.literal(true),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateOpportunityInput = z.infer<typeof updateOpportunitySchema>;

export const opportunitySchema = z.object({
  id: idSchema,
  kind: z.enum(OPPORTUNITY_KINDS),
  organization: z.string(),
  title: z.string(),
  url: z.string().nullable(),
  place: z.string().nullable(),
  source: z.string().nullable(),
  /** 0 to 100, given by the search that found it. */
  score: z.number().int().min(0).max(100).nullable(),
  /** Why the search suggested it. */
  summary: z.string().nullable(),
  notes: z.string().nullable(),
  stage: z.enum(OPPORTUNITY_STAGES),
  /** Null while open. */
  outcome: z.enum(OPPORTUNITY_OUTCOMES).nullable(),
  closedOn: localDateSchema.nullable(),
  /** Last day to apply. */
  closesOn: localDateSchema.nullable(),
  appliedOn: localDateSchema.nullable(),
  repliedOn: localDateSchema.nullable(),
  /** Day of the interview or exam. */
  eventOn: localDateSchema.nullable(),
  eventTime: z.string().nullable(),
  /** Came from the search, so it is closed and never deleted. */
  imported: z.boolean(),
  createdAt: isoDateTimeSchema,
});
export type Opportunity = z.infer<typeof opportunitySchema>;

/** What a column cannot store: NUL and half of a surrogate pair. */
const UNSTORABLE = /[\0\p{Surrogate}]/gu;
const storable = (text: string) => text.search(UNSTORABLE) === -1;

const isBlank = (value: unknown) =>
  value == null || (typeof value === 'string' && value.replace(UNSTORABLE, '').trim() === '');

/** Without what counts as not sent: empty values, and the event of a job, which is the person's. */
function sentFields(item: unknown): unknown {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return item;
  const { kind } = item as { kind?: unknown };
  return Object.fromEntries(
    Object.entries(item).filter(
      ([name, value]) => !isBlank(value) && !(name === 'eventOn' && kind === 'JOB'),
    ),
  );
}

/** Cut by character, so that an emoji is never left in half. */
const cutText = (max: number) =>
  z
    .string('informe um texto')
    .transform((text) =>
      Array.from(text.replace(UNSTORABLE, '').trim()).slice(0, max).join('').trimEnd(),
    );
const importedDateSchema = z.iso.date('use uma data no formato AAAA-MM-DD');
const scoreMessage = 'use um número inteiro de 0 a 100';

/**
 * One item of the search. Texts over the limit are cut; an id or a link never is, because a cut
 * one is another one. The messages never quote what was sent.
 */
export const importedOpportunitySchema = z.preprocess(
  sentFields,
  z.object(
    {
      externalId: z
        .string('informe um texto de 1 a 300 caracteres')
        .max(300, 'use no máximo 300 caracteres')
        .refine(storable, 'tem um caractere inválido'),
      kind: z.enum(OPPORTUNITY_KINDS, 'use JOB ou EXAM'),
      organization: cutText(120),
      title: cutText(200),
      url: z
        .url({ protocol: /^https?$/, error: 'use um link http(s)' })
        .max(2000, 'use no máximo 2000 caracteres')
        .refine(storable, 'tem um caractere inválido')
        .optional(),
      place: cutText(120).optional(),
      source: cutText(60).optional(),
      score: z.int(scoreMessage).min(0, scoreMessage).max(100, scoreMessage).optional(),
      summary: cutText(500).optional(),
      closesOn: importedDateSchema.optional(),
      eventOn: importedDateSchema.optional(),
    },
    'o item deve ser um objeto',
  ),
);
export type ImportedOpportunity = z.infer<typeof importedOpportunitySchema>;

/** Only the envelope: each item is checked on its own, so a bad one does not stop the others. */
export const importOpportunitiesSchema = z.object(
  {
    items: z
      .array(z.unknown(), 'Envie uma lista em items')
      .min(1, 'Envie ao menos um item')
      .max(100, 'Envie no máximo 100 itens'),
  },
  'Envie um objeto com items',
);
export type ImportOpportunitiesInput = z.infer<typeof importOpportunitiesSchema>;

export const importResultSchema = z.object({
  /** As received; null when it was not a text. */
  externalId: z.string().nullable(),
  result: z.enum(['created', 'updated', 'unchanged', 'rejected']),
  /** Only when rejected. */
  error: z.string().optional(),
  /** Both as they are now; missing when rejected. */
  stage: z.enum(OPPORTUNITY_STAGES).optional(),
  outcome: z.enum(OPPORTUNITY_OUTCOMES).nullable().optional(),
});
export type ImportResult = z.infer<typeof importResultSchema>;

/** One result for each item sent, in the same order. */
export const importResponseSchema = z.object({ items: z.array(importResultSchema) });
export type ImportResponse = z.infer<typeof importResponseSchema>;
