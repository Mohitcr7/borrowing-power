import { describe, expect, it } from 'vitest';
import { CASE_1, CASE_2, LENDERS } from '../calculator/fixtures.js';
import { CalculatorTools } from './calculator-tools.js';

const calculate = (input: unknown) => {
  const { calculations } = new CalculatorTools(CASE_2, LENDERS).run('calculate_borrowing_power', input);
  return calculations[0]!;
};
const maximums = (calculation: ReturnType<typeof calculate>) =>
  calculation.lenders.map((lender) => [lender.maxBorrowing, lender.changeInMaxBorrowing]);

describe('calculate_borrowing_power', () => {
  // Expected values come from a separate Python script, not from this calculator.
  it('paying off the car loan', () => {
    const result = calculate({
      changes: [
        { input: 'monthlyLoanRepayments', operation: 'set', value: 0 },
        { input: 'loanBalances', operation: 'set', value: 0 },
      ],
    });
    expect(maximums(result)).toEqual([[960_000, 25_000], [1_007_000, 81_000], [960_000, 25_000]]);
    expect(result.changedInputs).toEqual([
      { input: 'monthlyLoanRepayments', from: 650, to: 0 },
      { input: 'loanBalances', from: 25_000, to: 0 },
    ]);
  });

  it('dropping the card limit to $5,000 only helps the lender limited by servicing', () => {
    const result = calculate({ changes: [{ input: 'creditCardLimits', operation: 'set', value: 5000 }] });
    expect(maximums(result)).toEqual([[935_000, 0], [973_000, 47_000], [935_000, 0]]);
  });

  it('does the percentage arithmetic for the model', () => {
    const result = calculate({
      changes: [
        { input: 'netMonthlyIncome', operation: 'increase_by_percent', value: 10 },
        { input: 'grossAnnualIncome', operation: 'increase_by_percent', value: 10 },
      ],
    });
    expect(maximums(result)).toEqual([[1_031_000, 96_000], [1_086_000, 160_000], [1_031_000, 96_000]]);
  });

  it.each([
    [{ changes: [{ input: 'loanBalances', operation: 'decrease_by', value: 30_000 }] }],
    [{ changes: [{ input: 'loanTermYears', operation: 'set', value: 90 }] }],
    [{ changes: [{ input: 'interestRatePct', operation: 'set', value: 1 }] }],
    [{}],
  ])('refuses %o', (input) => {
    expect(() => calculate(input)).toThrow();
  });
});

describe('rank_limiting_inputs', () => {
  const titles = (inputs: typeof CASE_1) =>
    new CalculatorTools(inputs, LENDERS)
      .run('rank_limiting_inputs', {})
      .calculations.map(({ title }) => title);

  it('ranks by the gain in the best offer', () => {
    expect(titles(CASE_2)).toEqual([
      'No dependants', // $1,095,000 from Lender B
      'Income 10% higher, before and after tax', // $1,086,000
      'Existing loans paid off', // $1,007,000
      'Credit cards closed', // $997,000
      "Living expenses at each lender's minimum", // no gain: already below the minimum
    ]);
  });

  it('leaves out inputs the client does not have', () => {
    expect(titles(CASE_1)).not.toContain('Existing loans paid off');
    expect(titles(CASE_1)).not.toContain('No dependants');
  });
});
