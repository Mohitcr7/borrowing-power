import { z } from 'zod';
import { clientInputsSchema } from '../calculator/client-inputs.js';
import type { ToolCalculation } from './calculator-tools.js';

export const askSchema = z.strictObject({
  inputs: clientInputsSchema,
  question: z
    .string({ error: 'Type a question' })
    .trim()
    .min(1, 'Type a question')
    .max(500, 'Use 500 characters or fewer'),
  /** Earlier questions in this chat, oldest first, so "and if it was $2,000?" makes sense. */
  history: z
    .array(z.strictObject({ question: z.string().max(500), answer: z.string().max(4000) }))
    .max(6)
    .default([]),
});

export type Ask = z.infer<typeof askSchema>;

export interface AssistantAnswer {
  answer: string;
  /** The tool results behind the answer, straight from the calculator. */
  calculations: ToolCalculation[];
}
