import { z } from 'zod';

/** Generic structured output used by the AI layer's tests (no real use case exists yet). */
export const sampleOutputSchema = z.object({
  complexity: z.number().int().min(1).max(5).describe('Complexidade de 1 (trivial) a 5'),
  estimatedMinutes: z.number().int().min(15).max(600).describe('Tempo em minutos'),
  splittable: z.boolean().describe('Se pode ser dividido em partes'),
  rationale: z.string().min(1).max(280).describe('Justificativa curta em português'),
});
