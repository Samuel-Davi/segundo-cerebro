import { z } from 'zod';
import { idSchema, webUrlSchema } from './common';
import { localDateSchema } from './learning';

/** A recruiter reads a few projects, not a list of everything. */
export const PORTFOLIO_MAX_PROJECTS = 5;
export const PORTFOLIO_MAX_LEARNINGS = 3;
export const PORTFOLIO_MAX_TECHNOLOGIES = 8;

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, 'Escreva algo ou deixe em branco')
    .max(max, `Máximo de ${max} caracteres`);
const url = webUrlSchema.max(300, 'Máximo de 300 caracteres');

/** What the person says about themselves. Nothing is copied from the account. */
const profileShape = {
  displayName: text(80).nullable(),
  headline: text(160).nullable(),
  about: text(1200).nullable(),
  email: z.email('Informe um e-mail válido').max(254, 'Máximo de 254 caracteres').nullable(),
  linkedinUrl: url.nullable(),
  githubUrl: url.nullable(),
  resumeUrl: url.nullable(),
};

/** `null` clears a field. */
export const updatePortfolioSchema = z
  .object(profileShape)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Informe ao menos um campo');
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioSchema>;

const storyShape = {
  problem: text(400).nullable(),
  contribution: text(600).nullable(),
  result: text(400).nullable(),
  technologies: z
    .array(text(30))
    .max(PORTFOLIO_MAX_TECHNOLOGIES, `Máximo de ${PORTFOLIO_MAX_TECHNOLOGIES} tecnologias`),
};

const uniqueIds = (max: number, message: string) =>
  z
    .array(idSchema)
    .max(max, message)
    .refine((ids) => new Set(ids).size === ids.length, 'Itens repetidos');

/** The whole story of one project; it replaces what was there. */
export const setPortfolioProjectSchema = z.object({
  ...storyShape,
  /** Learnings applied in this project that may be shown. */
  learningIds: uniqueIds(
    PORTFOLIO_MAX_LEARNINGS,
    `Máximo de ${PORTFOLIO_MAX_LEARNINGS} aprendizados`,
  ),
});
export type SetPortfolioProjectInput = z.infer<typeof setPortfolioProjectSchema>;

/** Every chosen project, in the new order. */
export const portfolioOrderSchema = z.object({
  projectIds: uniqueIds(PORTFOLIO_MAX_PROJECTS, `Máximo de ${PORTFOLIO_MAX_PROJECTS} projetos`),
});
export type PortfolioOrderInput = z.infer<typeof portfolioOrderSchema>;

export const portfolioProjectSchema = z.object({
  projectId: idSchema,
  // These three belong to the project and are only read here.
  name: z.string(),
  description: z.string().nullable(),
  url: z.string().nullable(),
  ...storyShape,
  /** Only the ones still applied. The idea and the date: nothing else of a learning is public. */
  learnings: z.array(z.object({ id: idSchema, idea: z.string(), appliedAt: localDateSchema })),
});
export type PortfolioProject = z.infer<typeof portfolioProjectSchema>;

export const portfolioSchema = z.object({
  ...profileShape,
  projects: z.array(portfolioProjectSchema),
});
export type Portfolio = z.infer<typeof portfolioSchema>;
