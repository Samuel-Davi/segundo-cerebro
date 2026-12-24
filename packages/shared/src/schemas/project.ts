import { z } from 'zod';
import { idSchema, isoDateTimeSchema, uniqueIds, webUrlSchema } from './common';
import { learningLinkSchema, learningSchema, localDateSchema } from './learning';

export const PROJECT_STAGES = ['ACTIVE', 'PAUSED', 'DONE'] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];

export const PROJECT_MAX_STEPS = 100;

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
const projectUrlSchema = webUrlSchema.max(300, 'Máximo de 300 caracteres');
const stageSchema = z.enum(PROJECT_STAGES);
const goalSchema = z.string().trim().min(1, 'Escreva a meta').max(200, 'Máximo de 200 caracteres');
const stepTextSchema = z
  .string()
  .trim()
  .min(1, 'Escreva o passo')
  .max(200, 'Máximo de 200 caracteres');

export const createProjectSchema = z.object({
  name: projectNameSchema,
  description: descriptionSchema.optional(),
  url: projectUrlSchema.optional(),
  stage: stageSchema.optional(),
  goal: goalSchema.optional(),
  dueOn: localDateSchema.optional(),
  important: z.boolean().optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

/** `null` clears `description`/`url`/`goal`/`dueOn`. A project never goes back to having no stage. */
export const updateProjectSchema = createProjectSchema
  .extend({
    description: descriptionSchema.nullable(),
    url: projectUrlSchema.nullable(),
    goal: goalSchema.nullable(),
    dueOn: localDateSchema.nullable(),
    pinned: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

/** Every project of the user, in the new order. Pinned ones stay first whatever the order says. */
export const projectOrderSchema = z.object({
  projectIds: uniqueIds(500, 'Máximo de 500 projetos'),
});
export type ProjectOrderInput = z.infer<typeof projectOrderSchema>;

const countSchema = z.number().int().nonnegative();

export const projectStepSchema = z.object({
  id: idSchema,
  text: z.string(),
  doneOn: localDateSchema.nullable(),
});
export type ProjectStep = z.infer<typeof projectStepSchema>;

export const projectSchema = z.object({
  id: idSchema,
  name: z.string(),
  description: z.string().nullable(),
  url: z.string().nullable(),
  pinned: z.boolean(),
  plannedCount: countSchema,
  appliedCount: countSchema,
  createdAt: isoDateTimeSchema,
  /** Null while the project is still to be classified. */
  stage: stageSchema.nullable(),
  goal: z.string().nullable(),
  dueOn: localDateSchema.nullable(),
  important: z.boolean(),
  /** Last change to stage, goal, due date, importance or steps; written by the server. */
  progressAt: isoDateTimeSchema.nullable(),
  /** Last push to the project's GitHub repository; written by the server. */
  // The default lets the site read an API that does not send it yet: one push publishes both.
  pushedAt: isoDateTimeSchema.nullable().default(null),
  /** First open step. */
  nextStep: projectStepSchema.pick({ id: true, text: true }).nullable(),
  openSteps: countSchema,
  doneSteps: countSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const projectDetailSchema = projectSchema.extend({
  /** Open ones in order, then done ones, most recently done first. */
  steps: z.array(projectStepSchema),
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

export const createProjectStepSchema = z.object({ text: stepTextSchema });
export type CreateProjectStepInput = z.infer<typeof createProjectStepSchema>;

export const updateProjectStepSchema = z
  .object({ text: stepTextSchema, done: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdateProjectStepInput = z.infer<typeof updateProjectStepSchema>;

/** Every open step of the project, in the new order. */
export const projectStepOrderSchema = z.object({
  stepIds: uniqueIds(PROJECT_MAX_STEPS, `Máximo de ${PROJECT_MAX_STEPS} passos`),
});
export type ProjectStepOrderInput = z.infer<typeof projectStepOrderSchema>;
