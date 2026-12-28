import { Decimal } from 'decimal.js';
import { z } from 'zod';
import { type ClientInputs, clientInputsSchema } from '../calculator/client-inputs.js';

const NUMERIC_INPUTS = [
  'dependants',
  'netMonthlyIncome',
  'grossAnnualIncome',
  'monthlyRentalIncome',
  'monthlyLivingExpenses',
  'monthlyLoanRepayments',
  'loanBalances',
  'creditCardLimits',
  'loanTermYears',
] as const satisfies (keyof ClientInputs)[];

/**
 * A what-if, as the model describes it. It says "increase by 10 percent" and
 * leaves the arithmetic to `applyChanges`, so it never works out a new input itself.
 */
export const inputChangesSchema = z.strictObject({
  applicantType: z.enum(['single', 'couple']).optional().describe('Only if the question changes it.'),
  changes: z
    .array(
      z.strictObject({
        input: z.enum(NUMERIC_INPUTS),
        operation: z.enum(['set', 'increase_by', 'decrease_by', 'increase_by_percent', 'decrease_by_percent']),
        value: z.number().min(0).describe('Dollars, a count, or a percentage, to suit the operation.'),
      }),
    )
    .max(10)
    .describe('Changes to the current client inputs. Send an empty list to use them as they are.'),
});

export type InputChanges = z.infer<typeof inputChangesSchema>;

export interface ChangedInput {
  input: keyof ClientInputs;
  from: number | string;
  to: number | string;
}

/** Applies a what-if and checks the outcome like any other client. Throws a ZodError if it is not valid. */
export function applyChanges(inputs: ClientInputs, { applicantType, changes }: InputChanges): ClientInputs {
  const next = { ...inputs, ...(applicantType && { applicantType }) };
  for (const { input, operation, value } of changes) {
    const current = new Decimal(next[input]);
    const changed = {
      set: () => new Decimal(value),
      increase_by: () => current.plus(value),
      decrease_by: () => current.minus(value),
      increase_by_percent: () => current.times(new Decimal(100).plus(value)).div(100),
      decrease_by_percent: () => current.times(new Decimal(100).minus(value)).div(100),
    }[operation]();
    next[input] = changed.toDecimalPlaces(2).toNumber();
  }
  return clientInputsSchema.parse(next);
}

export function listChangedInputs(before: ClientInputs, after: ClientInputs): ChangedInput[] {
  return (Object.keys(before) as (keyof ClientInputs)[])
    .filter((input) => before[input] !== after[input])
    .map((input) => ({ input, from: before[input], to: after[input] }));
}
