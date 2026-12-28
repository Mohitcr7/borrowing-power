import { describe, expect, it } from 'vitest';
import { clientInputsSchema, findInputWarnings } from './client-inputs.js';
import { CASE_1, CASE_2 } from './fixtures.js';

const errorFor = (change: Record<string, unknown>) => {
  const result = clientInputsSchema.safeParse({ ...CASE_2, ...change });
  return result.error?.issues.map((issue) => [issue.path.join('.'), issue.message]);
};

describe('client inputs', () => {
  it.each([
    [{ netMonthlyIncome: -1 }, 'netMonthlyIncome', "This can't be negative"],
    [{ netMonthlyIncome: null }, 'netMonthlyIncome', 'Enter the income after tax, per month'],
    [{ netMonthlyIncome: 'abc' }, 'netMonthlyIncome', 'Enter a number, such as 4500'],
    [{ netMonthlyIncome: Infinity }, 'netMonthlyIncome', 'Enter a number, such as 4500'],
    [{ creditCardLimits: 10.005 }, 'creditCardLimits', 'Use at most two decimal places'],
    [{ loanBalances: 1e12 }, 'loanBalances', 'This is over $100,000,000. Check for extra zeros'],
    [{ dependants: 1.5 }, 'dependants', 'Enter a whole number'],
    [{ loanTermYears: 0 }, 'loanTermYears', 'Enter at least 1 year'],
    [{ applicantType: 'trust' }, 'applicantType', 'Choose single or couple'],
  ])('rejects %o', (change, field, message) => {
    expect(errorFor(change)).toEqual([[field, message]]);
  });

  it('rejects a misspelled field instead of ignoring it', () => {
    expect(errorFor({ dependents: 3 })).toHaveLength(1);
  });

  it('accepts cents, and defaults the term to 30 years', () => {
    const { loanTermYears: _, ...rest } = { ...CASE_2, netMonthlyIncome: 12_800.55 };
    expect(clientInputsSchema.parse(rest).loanTermYears).toBe(30);
  });
});

describe('input warnings', () => {
  it('stays quiet on ordinary clients', () => {
    expect(findInputWarnings(CASE_1)).toEqual([]);
    expect(findInputWarnings(CASE_2)).toEqual([]);
  });

  it('questions figures that contradict each other', () => {
    const fields = (change: object) => findInputWarnings({ ...CASE_2, ...change }).map((w) => w.field);
    expect(fields({ grossAnnualIncome: 16_000 })).toEqual(['grossAnnualIncome']);
    expect(fields({ loanBalances: 0 })).toEqual(['loanBalances']);
    expect(fields({ monthlyLoanRepayments: 0 })).toEqual(['monthlyLoanRepayments']);
  });
});
