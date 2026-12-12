import { z } from 'zod';

export const idSchema = z.uuid();
export const isoDateTimeSchema = z.iso.datetime({ offset: true, message: 'Data/hora inválida' });

/** Links people open: http(s) only, so a stored `javascript:` can never be clicked. */
export const webUrlSchema = z.url({ protocol: /^https?$/, error: 'Use um link http(s)' });

/** At most 10 distinct ids, for the sets an item is linked to. */
export const idListSchema = z
  .array(idSchema)
  .max(10, 'Máximo de 10 itens')
  .refine((ids) => new Set(ids).size === ids.length, 'Itens repetidos');

export const apiErrorSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** Key for per-user name uniqueness: case-insensitive, ignoring surrounding spaces. */
export function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase('pt-BR');
}

export const uniqueIds = (max: number, message: string) =>
  z
    .array(idSchema)
    .max(max, message)
    .refine((ids) => new Set(ids).size === ids.length, 'Itens repetidos');
