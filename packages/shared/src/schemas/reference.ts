import { z } from 'zod';
import { idListSchema, idSchema, isoDateTimeSchema, webUrlSchema } from './common';
import { themeSchema } from './theme';

export const REFERENCE_KINDS = ['ARTICLE', 'VIDEO', 'POST', 'OTHER'] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

const kindSchema = z.enum(REFERENCE_KINDS);
const urlSchema = webUrlSchema.max(2000, 'Máximo de 2000 caracteres');
const titleSchema = z
  .string()
  .trim()
  .min(1, 'Informe o título')
  .max(200, 'Máximo de 200 caracteres');
// Short on purpose: the list shows it whole.
const whyKeepSchema = z
  .string()
  .trim()
  .min(1, 'Escreva por que guardou')
  .max(500, 'Máximo de 500 caracteres');

export const createReferenceSchema = z.object({
  url: urlSchema,
  kind: kindSchema,
  title: titleSchema.optional(),
  whyKeep: whyKeepSchema.optional(),
  themeIds: idListSchema.optional(),
});
export type CreateReferenceInput = z.infer<typeof createReferenceSchema>;

/** `null` clears `title`/`whyKeep`; `themeIds` replaces the whole set. */
export const updateReferenceSchema = createReferenceSchema
  .extend({ title: titleSchema.nullable(), whyKeep: whyKeepSchema.nullable() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateReferenceInput = z.infer<typeof updateReferenceSchema>;

export const referenceSchema = z.object({
  id: idSchema,
  url: z.string(),
  kind: kindSchema,
  title: z.string().nullable(),
  whyKeep: z.string().nullable(),
  themes: z.array(themeSchema.pick({ id: true, name: true, color: true })),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Reference = z.infer<typeof referenceSchema>;

/** A link as typed or pasted, made whole: "site.com/x" → "https://site.com/x". */
export function completeUrl(typed: string): string {
  const url = typed.trim();
  return !url || /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
}
