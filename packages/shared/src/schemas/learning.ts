import { z } from 'zod';
import { idSchema, isoDateTimeSchema } from './common';
import { themeSchema } from './theme';

export const SOURCE_KINDS = ['CLASS', 'COURSE', 'BOOK', 'TALK', 'ARTICLE', 'OTHER'] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export const LINK_STATUSES = ['PLANNED', 'APPLIED'] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

/** Calendar date without time (`YYYY-MM-DD`), in the user's time zone. */
export const localDateSchema = z.iso.date('Data inválida');

const sourceKindSchema = z.enum(SOURCE_KINDS);
const linkStatusSchema = z.enum(LINK_STATUSES);

const longTextSchema = z.string().trim().max(2000, 'Máximo de 2000 caracteres');
const ideaSchema = longTextSchema.min(1, 'Escreva a ideia');
const howToApplySchema = longTextSchema.min(1, 'Escreva como aplicar');
const sourceTitleSchema = z
  .string()
  .trim()
  .min(1, 'Informe o nome da fonte')
  .max(120, 'Máximo de 120 caracteres');
const idListSchema = z
  .array(idSchema)
  .max(10, 'Máximo de 10 itens')
  .refine((ids) => new Set(ids).size === ids.length, 'Itens repetidos');

/** Projects chosen here are linked as `PLANNED`. */
export const createLearningSchema = z.object({
  sourceKind: sourceKindSchema,
  idea: ideaSchema,
  sourceTitle: sourceTitleSchema.optional(),
  howToApply: howToApplySchema.optional(),
  themeIds: idListSchema.optional(),
  projectIds: idListSchema.optional(),
});
export type CreateLearningInput = z.infer<typeof createLearningSchema>;

/** `null` clears `sourceTitle`/`howToApply`; `themeIds` replaces the whole set. */
export const updateLearningSchema = createLearningSchema
  .extend({
    sourceTitle: sourceTitleSchema.nullable(),
    howToApply: howToApplySchema.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateLearningInput = z.infer<typeof updateLearningSchema>;

export const learningLinkSchema = z.object({
  projectId: idSchema,
  projectName: z.string(),
  status: linkStatusSchema,
  appliedAt: localDateSchema.nullable(),
});
export type LearningLink = z.infer<typeof learningLinkSchema>;

export const learningSchema = z.object({
  id: idSchema,
  number: z.number().int().positive(),
  sourceKind: sourceKindSchema,
  sourceTitle: z.string().nullable(),
  idea: z.string(),
  howToApply: z.string().nullable(),
  themes: z.array(themeSchema.pick({ id: true, name: true, color: true })),
  projects: z.array(learningLinkSchema),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Learning = z.infer<typeof learningSchema>;

/** The "not in the future" rule depends on the user's time zone, so the API checks it. */
export const setLinkSchema = z.object({
  status: linkStatusSchema,
  appliedAt: localDateSchema.optional(),
});
export type SetLinkInput = z.infer<typeof setLinkSchema>;

/** APPLIED/PLANNED: has a link with that status. NONE: has no links. */
export const learningFiltersSchema = z.object({
  theme: idSchema.optional(),
  project: idSchema.optional(),
  status: z.enum([...LINK_STATUSES, 'NONE']).optional(),
});
export type LearningFilters = z.infer<typeof learningFiltersSchema>;

const countSchema = z.number().int().nonnegative();

export const learningStatsSchema = z.object({
  total: countSchema,
  applied: countSchema,
  appliedPercent: countSchema.max(100),
  thisWeek: countSchema,
});
export type LearningStats = z.infer<typeof learningStatsSchema>;

export function appliedPercent(applied: number, total: number): number {
  return total === 0 ? 0 : Math.round((applied / total) * 100);
}
