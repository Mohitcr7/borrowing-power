import { z } from 'zod';

const MAX_MONEY = 100_000_000;

/** A dollar amount: a number, not negative, with whole cents. */
const money = (missing: string) =>
  z
    .number({ error: (issue) => (issue.input == null ? missing : 'Enter a number, such as 4500') })
    .min(0, "This can't be negative")
    .max(MAX_MONEY, 'This is over $100,000,000. Check for extra zeros')
    .refine((value) => Number(value.toFixed(2)) === value, 'Use at most two decimal places');

const wholeNumber = (missing: string) =>
  z
    .number({ error: (issue) => (issue.input == null ? missing : 'Enter a whole number') })
    .int('Enter a whole number');

/** Everything a broker enters about a client. All amounts are Australian dollars. */
export const clientInputsSchema = z.strictObject({
  applicantType: z.enum(['single', 'couple'], { error: 'Choose single or couple' }),
  dependants: wholeNumber('Enter the number of dependants, or 0')
    .min(0, "This can't be negative")
    .max(20, 'Enter 20 or fewer'),
  netMonthlyIncome: money('Enter the income after tax, per month'),
  grossAnnualIncome: money('Enter the income before tax, per year'),
  monthlyRentalIncome: money('Enter the rent per month, or 0'),
  monthlyLivingExpenses: money('Enter the living expenses per month, or 0'),
  monthlyLoanRepayments: money('Enter the repayments per month, or 0'),
  loanBalances: money('Enter the total still owed, or 0'),
  creditCardLimits: money('Enter the total of all card limits, or 0'),
  loanTermYears: wholeNumber('Enter the loan term in years')
    .min(1, 'Enter at least 1 year')
    .max(40, 'Enter 40 years or fewer')
    .default(30),
});

export type ClientInputs = z.infer<typeof clientInputsSchema>;

export interface InputWarning {
  field: keyof ClientInputs;
  message: string;
}

/**
 * Entries that are allowed but look like a slip. They never block a result,
 * because each one has a legitimate explanation.
 */
export function findInputWarnings(inputs: ClientInputs): InputWarning[] {
  const warnings: InputWarning[] = [];
  if (inputs.netMonthlyIncome * 12 > inputs.grossAnnualIncome) {
    warnings.push({
      field: 'grossAnnualIncome',
      message: 'This is less than a year of the after-tax income. Check both figures.',
    });
  }
  if (inputs.monthlyLoanRepayments > 0 && inputs.loanBalances === 0) {
    warnings.push({
      field: 'loanBalances',
      message: 'There are loan repayments but no balance. The DTI limit may be too high.',
    });
  }
  if (inputs.loanBalances > 0 && inputs.monthlyLoanRepayments === 0) {
    warnings.push({
      field: 'monthlyLoanRepayments',
      message: 'There is a loan balance but no repayment. The servicing limit may be too high.',
    });
  }
  return warnings;
}
