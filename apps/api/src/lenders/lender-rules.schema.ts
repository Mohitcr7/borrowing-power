import { z } from 'zod';

const number = (max: number, decimals: number, tooHigh: string) =>
  z
    .number({ error: 'Enter a number' })
    .min(0, "This can't be negative")
    .max(max, tooHigh)
    .refine((value) => Number(value.toFixed(decimals)) === value, `Use at most ${decimals} decimal places`);

const percent = (max: number, decimals: number) => number(max, decimals, `Enter ${max}% or less`);
const dollars = () => number(1_000_000, 2, 'Enter $1,000,000 or less');

/** One lender's policy, as typed into the admin screen. 6.09 means 6.09%. */
export const lenderRulesSchema = z.strictObject({
  name: z.string({ error: 'Enter a name' }).trim().min(1, 'Enter a name').max(60, 'Use 60 characters or fewer'),
  interestRatePct: percent(30, 3),
  bufferPct: percent(10, 3),
  rentalSharePct: percent(100, 2),
  cardCommitmentPct: percent(100, 2),
  minExpensesSingle: dollars(),
  minExpensesCouple: dollars(),
  minExpensesPerDependant: dollars(),
  maxDti: number(50, 2, 'Enter 50 or less').refine((value) => value > 0, 'Enter more than 0'),
});

export type LenderRulesInput = z.infer<typeof lenderRulesSchema>;
