import { z } from 'zod';
import { idSchema, isoDateTimeSchema } from './common';
import { learningLinkSchema, learningSchema } from './learning';

const projectNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe o nome do projeto')
  .max(60, 'Máximo de 60 caracteres');
const descriptionSchema = z
  .string()
  .trim()
  .min(1, 'Informe a descrição')
  .max(280, 'Máximo de 280 caracteres');
const projectUrlSchema = z
  .url({ protocol: /^https?$/, error: 'Use um link http(s)' })
  .max(300, 'Máximo de 300 caracteres');

export const createProjectSchema = z.object({
  name: projectNameSchema,
  description: descriptionSchema.optional(),
  url: projectUrlSchema.optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

/** `null` clears `description`/`url`. */
export const updateProjectSchema = createProjectSchema
  .extend({
    description: descriptionSchema.nullable(),
    url: projectUrlSchema.nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

const countSchema = z.number().int().nonnegative();

export const projectSchema = z.object({
  id: idSchema,
  name: z.string(),
  description: z.string().nullable(),
  url: z.string().nullable(),
  plannedCount: countSchema,
  appliedCount: countSchema,
  createdAt: isoDateTimeSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const projectDetailSchema = projectSchema.extend({
  items: z.array(
    learningLinkSchema.pick({ status: true, appliedAt: true }).extend({
      learning: learningSchema.pick({
        id: true,
        number: true,
        idea: true,
        sourceKind: true,
        sourceTitle: true,
      }),
    }),
  ),
});
export type ProjectDetail = z.infer<typeof projectDetailSchema>;
