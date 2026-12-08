import { z } from 'zod';
import { idSchema, isoDateTimeSchema } from './common';

/** Palette names, not hex: the visual identity decides the actual tones later. */
export const THEME_COLORS = [
  'indigo',
  'blue',
  'teal',
  'green',
  'amber',
  'orange',
  'rose',
  'violet',
] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];

export const themeNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe o nome do tema')
  .max(40, 'Máximo de 40 caracteres');
const themeColorSchema = z.enum(THEME_COLORS);

export const createThemeSchema = z.object({ name: themeNameSchema, color: themeColorSchema });
export type CreateThemeInput = z.infer<typeof createThemeSchema>;

export const updateThemeSchema = z
  .object({ name: themeNameSchema, color: themeColorSchema })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateThemeInput = z.infer<typeof updateThemeSchema>;

export const themeSchema = z.object({
  id: idSchema,
  name: themeNameSchema,
  color: themeColorSchema,
  createdAt: isoDateTimeSchema,
});
export type Theme = z.infer<typeof themeSchema>;

/** Key for per-user uniqueness: case-insensitive, ignoring surrounding spaces. */
export function normalizeThemeName(name: string): string {
  return name.trim().toLocaleLowerCase('pt-BR');
}
