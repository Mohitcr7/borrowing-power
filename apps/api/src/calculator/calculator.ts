import { Decimal } from 'decimal.js';
import type { ClientInputs, InputWarning } from './client-inputs.js';

/**
 * Decimal arithmetic, not floats. The maximum is rounded DOWN to $1,000, and in
 * floats 170,000 x 6.1 is 1,036,999.9999999999, which would cost the client $1,000.
 */
const Dec = Decimal.clone({ precision: 40 });

/** One lender's policy. Percentages are stored as written: 6.09 means 6.09%. */
export interface LenderRules {
  id: string;
  name: string;
  interestRatePct: number;
  bufferPct: number;
  rentalSharePct: number;
  cardCommitmentPct: number;
  minExpensesSingle: number;
  minExpensesCouple: number;
  minExpensesPerDependant: number;
  maxDti: number;
}

export type LimitApplied = 'SERVICING' | 'DTI';

export interface LenderResult {
  lenderId: string;
  lenderName: string;
  maxBorrowing: number;
  monthlyRepayment: number;
  limitApplied: LimitApplied;
  breakdown: {
    minimumExpenses: number;
    livingExpensesUsed: number;
    rentalIncomeCounted: number;
    cardCommitment: number;
    monthlySurplus: number;
    interestRatePct: number;
    assessmentRatePct: number;
    servicingLimit: number;
    /** Can be negative, when existing debt is already over the lender's cap. */
    dtiLimit: number;
  };
}

export interface Comparison {
  results: LenderResult[];
  /** Every lender that shares the highest amount. Empty when nobody will lend. */
  topLenderIds: string[];
}

/** A comparison, plus anything about the inputs worth a second look. */
export interface Calculation extends Comparison {
  warnings: InputWarning[];
}

/**
 * How many dollars of loan one dollar of monthly repayment supports:
 * (1 - (1 + r)^-n) / r. At 0% interest that formula divides by zero, and its
 * limit is simply the number of months.
 */
function loanPerDollarOfRepayment(annualRatePct: Decimal, termYears: number): Decimal {
  const months = termYears * 12;
  const r = annualRatePct.div(1200);
  if (r.isZero()) return new Dec(months);
  return new Dec(1).minus(r.plus(1).pow(-months)).div(r);
}

const toCents = (value: Decimal) => value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();

export function calculateForLender(inputs: ClientInputs, rules: LenderRules): LenderResult {
  const baseExpenses =
    inputs.applicantType === 'single' ? rules.minExpensesSingle : rules.minExpensesCouple;
  const minimumExpenses = new Dec(rules.minExpensesPerDependant)
    .times(inputs.dependants)
    .plus(baseExpenses);
  const livingExpensesUsed = Dec.max(inputs.monthlyLivingExpenses, minimumExpenses);

  const rentalIncomeCounted = new Dec(inputs.monthlyRentalIncome).times(rules.rentalSharePct).div(100);
  const cardCommitment = new Dec(inputs.creditCardLimits).times(rules.cardCommitmentPct).div(100);
  const monthlySurplus = new Dec(inputs.netMonthlyIncome)
    .plus(rentalIncomeCounted)
    .minus(livingExpensesUsed)
    .minus(inputs.monthlyLoanRepayments)
    .minus(cardCommitment);

  const interestRate = new Dec(rules.interestRatePct);
  const assessmentRate = interestRate.plus(rules.bufferPct);
  const servicingLimit = Dec.max(monthlySurplus, 0).times(
    loanPerDollarOfRepayment(assessmentRate, inputs.loanTermYears),
  );
  const dtiLimit = new Dec(inputs.grossAnnualIncome).times(rules.maxDti).minus(inputs.loanBalances);

  const limitApplied: LimitApplied = dtiLimit.lt(servicingLimit) ? 'DTI' : 'SERVICING';
  const maxBorrowing = Dec.max(Dec.min(servicingLimit, dtiLimit), 0).div(1000).floor().times(1000);
  const monthlyRepayment = maxBorrowing.div(
    loanPerDollarOfRepayment(interestRate, inputs.loanTermYears),
  );

  return {
    lenderId: rules.id,
    lenderName: rules.name,
    maxBorrowing: maxBorrowing.toNumber(),
    monthlyRepayment: toCents(monthlyRepayment),
    limitApplied,
    breakdown: {
      minimumExpenses: toCents(minimumExpenses),
      livingExpensesUsed: toCents(livingExpensesUsed),
      rentalIncomeCounted: toCents(rentalIncomeCounted),
      cardCommitment: toCents(cardCommitment),
      monthlySurplus: toCents(monthlySurplus),
      interestRatePct: interestRate.toNumber(),
      assessmentRatePct: assessmentRate.toNumber(),
      servicingLimit: toCents(servicingLimit),
      dtiLimit: toCents(dtiLimit),
    },
  };
}

export function compareLenders(inputs: ClientInputs, lenders: LenderRules[]): Comparison {
  const results = lenders.map((rules) => calculateForLender(inputs, rules));
  const highest = Math.max(0, ...results.map((result) => result.maxBorrowing));
  const topLenderIds =
    highest === 0
      ? []
      : results.filter((result) => result.maxBorrowing === highest).map((result) => result.lenderId);
  return { results, topLenderIds };
}
