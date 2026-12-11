import { z } from 'zod';

export const idSchema = z.uuid();
export const isoDateTimeSchema = z.iso.datetime({ offset: true, message: 'Data/hora inválida' });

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
