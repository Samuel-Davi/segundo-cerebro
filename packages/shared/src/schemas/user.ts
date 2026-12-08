import { z } from 'zod';
import { isValidTimeZone } from '../time';
import { emailSchema } from './auth';
import { idSchema } from './common';

const timezoneSchema = z.string().refine(isValidTimeZone, 'Fuso horário inválido');

export const userSchema = z.object({
  id: idSchema,
  name: z.string(),
  email: emailSchema,
  timezone: timezoneSchema,
});
export type User = z.infer<typeof userSchema>;

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1, 'Informe o nome').max(80, 'Máximo de 80 caracteres'),
    timezone: timezoneSchema,
  })
  .partial();
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
