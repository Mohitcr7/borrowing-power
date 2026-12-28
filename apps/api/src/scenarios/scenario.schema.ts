import { z } from 'zod';
import type { Comparison } from '../calculator/calculator.js';
import { type ClientInputs, clientInputsSchema } from '../calculator/client-inputs.js';

/** Results are not accepted from the browser. The server works them out on every save. */
export const saveScenarioSchema = z.strictObject({
  name: z
    .string({ error: 'Name this scenario' })
    .trim()
    .min(1, 'Name this scenario')
    .max(80, 'Use 80 characters or fewer'),
  inputs: clientInputsSchema,
});

export type SaveScenario = z.infer<typeof saveScenarioSchema>;

export interface SavedScenario {
  id: string;
  name: string;
  inputs: ClientInputs;
  /** The comparison as it stood when the scenario was last saved. */
  comparison: Comparison;
  updatedAt: string;
}
