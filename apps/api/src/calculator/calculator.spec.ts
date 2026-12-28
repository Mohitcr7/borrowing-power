import { describe, expect, it } from 'vitest';
import { calculateForLender, compareLenders } from './calculator.js';
import { CASE_1, CASE_2, CASE_3, LENDER_A, LENDER_B, LENDER_C, LENDERS } from './fixtures.js';

describe('reference cases from the brief', () => {
  it.each([
    ['1', CASE_1, LENDER_A, 579_000, 'SERVICING', 3504.97],
    ['1', CASE_1, LENDER_B, 554_000, 'SERVICING', 3282.43],
    ['1', CASE_1, LENDER_C, 607_000, 'SERVICING', 3753.21],
    ['2', CASE_2, LENDER_A, 935_000, 'DTI', 5660.01],
    ['2', CASE_2, LENDER_B, 926_000, 'SERVICING', 5486.52],
    ['2', CASE_2, LENDER_C, 935_000, 'DTI', 5781.3],
    ['3', CASE_3, LENDER_A, 0, 'SERVICING', 0],
    ['3', CASE_3, LENDER_B, 0, 'SERVICING', 0],
    ['3', CASE_3, LENDER_C, 6000, 'SERVICING', 37.1],
  ] as const)('case %s, %#', (_case, inputs, lender, maxBorrowing, limitApplied, monthlyRepayment) => {
    expect(calculateForLender(inputs, lender)).toMatchObject({
      maxBorrowing,
      limitApplied,
      monthlyRepayment,
    });
  });

  it('shows the working for case 2, Lender B', () => {
    expect(calculateForLender(CASE_2, LENDER_B).breakdown).toEqual({
      minimumExpenses: 6000,
      livingExpensesUsed: 6000,
      rentalIncomeCounted: 1800,
      cardCommitment: 570,
      monthlySurplus: 7380,
      interestRatePct: 5.89,
      assessmentRatePct: 8.89,
      servicingLimit: 926_297.26,
      dtiLimit: 1_095_000,
    });
  });
});

describe('edge cases', () => {
  it('lends nothing when the surplus is exactly zero', () => {
    // 4,050 in, less 3,200 minimum expenses, 700 of repayments and 150 for the card.
    const inputs = { ...CASE_3, netMonthlyIncome: 4050, monthlyLoanRepayments: 700 };
    const result = calculateForLender(inputs, LENDER_C);
    expect(result.breakdown.monthlySurplus).toBe(0);
    expect(result).toMatchObject({ maxBorrowing: 0, monthlyRepayment: 0, limitApplied: 'SERVICING' });
  });

  it('never returns a negative amount when existing debt is over the DTI cap', () => {
    const result = calculateForLender({ ...CASE_1, loanBalances: 900_000 }, LENDER_A);
    expect(result).toMatchObject({ maxBorrowing: 0, monthlyRepayment: 0, limitApplied: 'DTI' });
    expect(result.breakdown.dtiLimit).toBe(-120_000);
  });

  it('does not lose $1,000 to floating point when a limit is a whole number of thousands', () => {
    expect(170_000 * 6.1).toBeLessThan(1_037_000); // the float is a hair short
    const inputs = { ...CASE_1, netMonthlyIncome: 50_000, grossAnnualIncome: 170_000 };
    expect(calculateForLender(inputs, { ...LENDER_A, maxDti: 6.1 }).maxBorrowing).toBe(1_037_000);
  });

  it('handles a 0% rate, where the repayment formula would divide by zero', () => {
    const free = { ...LENDER_A, interestRatePct: 0, bufferPct: 0 };
    const result = calculateForLender({ ...CASE_1, loanTermYears: 10 }, free);
    expect(result.breakdown.servicingLimit).toBe(4700 * 120);
    expect(result.monthlyRepayment).toBe(4700);
  });

  it('uses declared expenses only when they are above the lender minimum', () => {
    const used = (monthlyLivingExpenses: number) =>
      calculateForLender({ ...CASE_2, monthlyLivingExpenses }, LENDER_A).breakdown.livingExpensesUsed;
    expect(used(5499.99)).toBe(5500);
    expect(used(5500.01)).toBe(5500.01);
  });

  it('servicing limit repaid at the assessment rate costs exactly the surplus', () => {
    const { breakdown } = calculateForLender(CASE_2, LENDER_B);
    const r = breakdown.assessmentRatePct / 1200;
    const repayment = (breakdown.servicingLimit * r) / (1 - (1 + r) ** -360);
    expect(repayment).toBeCloseTo(breakdown.monthlySurplus, 3);
  });
});

describe('compareLenders', () => {
  it('names every lender that ties for the highest amount', () => {
    expect(compareLenders(CASE_2, LENDERS).topLenderIds).toEqual(['lender-a', 'lender-c']);
  });

  it('names nobody when no lender will lend', () => {
    expect(compareLenders({ ...CASE_3, netMonthlyIncome: 0 }, LENDERS).topLenderIds).toEqual([]);
    expect(compareLenders(CASE_1, [])).toEqual({ results: [], topLenderIds: [] });
  });
});
