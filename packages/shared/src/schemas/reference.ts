import { z } from 'zod';
import { idListSchema, idSchema, isoDateTimeSchema, webUrlSchema } from './common';
import { themeSchema } from './theme';

/** What a link can be. A `PRINT` is the only kind with an image, and never turns into a link. */
export const LINK_KINDS = ['ARTICLE', 'VIDEO', 'POST', 'OTHER'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const REFERENCE_KINDS = [...LINK_KINDS, 'PRINT'] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

/** What is stored. The host accepts 4.5 MB per request; the browser shrinks bigger images first. */
export const PRINT_MAX_BYTES = 4 * 1024 * 1024;
/** What browsers draw safely: SVG is out because it can carry scripts. */
export const PRINT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type PrintMimeType = (typeof PRINT_MIME_TYPES)[number];

const linkKindSchema = z.enum(LINK_KINDS);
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
  kind: linkKindSchema,
  title: titleSchema.optional(),
  whyKeep: whyKeepSchema.optional(),
  themeIds: idListSchema.optional(),
});
export type CreateReferenceInput = z.infer<typeof createReferenceSchema>;

/** The words that go with a print's image; where it came from is optional. */
export const createPrintSchema = createReferenceSchema.omit({ kind: true }).partial();
export type CreatePrintInput = z.infer<typeof createPrintSchema>;

/**
 * `null` clears a field (`url` only on a print); `themeIds` replaces the whole set. `kind` is
 * for links only.
 */
export const updateReferenceSchema = createReferenceSchema
  .extend({
    url: urlSchema.nullable(),
    title: titleSchema.nullable(),
    whyKeep: whyKeepSchema.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateReferenceInput = z.infer<typeof updateReferenceSchema>;

export const referenceSchema = z.object({
  id: idSchema,
  /** `null` only on a print. A print's image is at `/references/:id/image`. */
  url: z.string().nullable(),
  kind: z.enum(REFERENCE_KINDS),
  title: z.string().nullable(),
  whyKeep: z.string().nullable(),
  themes: z.array(themeSchema.pick({ id: true, name: true, color: true })),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Reference = z.infer<typeof referenceSchema>;

export const linkPreviewInputSchema = z.object({ url: urlSchema });
export type LinkPreviewInput = z.infer<typeof linkPreviewInputSchema>;

/** `null` when the page has no title or could not be read: never an error for who is saving. */
export const linkPreviewSchema = z.object({ title: z.string().nullable() });
export type LinkPreview = z.infer<typeof linkPreviewSchema>;

/** What the AI gets to read: text only, never a print's image. */
export const suggestReferenceSchema = z
  .object({ url: urlSchema, title: titleSchema, whyKeep: whyKeepSchema })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe o link, o título ou o porquê');
export type SuggestReferenceInput = z.infer<typeof suggestReferenceSchema>;

/** `newTheme` is a name to consider, not a theme that exists. */
export const referenceSuggestionSchema = z.object({
  kind: linkKindSchema,
  themeIds: z.array(idSchema),
  newTheme: z.string().nullable(),
});
export type ReferenceSuggestion = z.infer<typeof referenceSuggestionSchema>;

export const suggestionStatusSchema = z.object({ available: z.boolean() });
export type SuggestionStatus = z.infer<typeof suggestionStatusSchema>;

/** A link as typed or pasted, made whole: "site.com/x" → "https://site.com/x". */
export function completeUrl(typed: string): string {
  const url = typed.trim();
  return !url || /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
}
