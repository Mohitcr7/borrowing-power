import type { ClientInputs } from './client-inputs.js';
import type { LenderRules } from './calculator.js';

/** The brief's lender table and reference clients, for tests and the assistant's evaluation. */
export const LENDER_A: LenderRules = {
  id: 'lender-a',
  name: 'Lender A',
  interestRatePct: 6.09,
  bufferPct: 3,
  rentalSharePct: 80,
  cardCommitmentPct: 3,
  minExpensesSingle: 2500,
  minExpensesCouple: 3700,
  minExpensesPerDependant: 900,
  maxDti: 6,
};

export const LENDER_B: LenderRules = {
  id: 'lender-b',
  name: 'Lender B',
  interestRatePct: 5.89,
  bufferPct: 3,
  rentalSharePct: 75,
  cardCommitmentPct: 3.8,
  minExpensesSingle: 2700,
  minExpensesCouple: 4000,
  minExpensesPerDependant: 1000,
  maxDti: 7,
};

export const LENDER_C: LenderRules = {
  id: 'lender-c',
  name: 'Lender C',
  interestRatePct: 6.29,
  bufferPct: 2.5,
  rentalSharePct: 85,
  cardCommitmentPct: 3,
  minExpensesSingle: 2400,
  minExpensesCouple: 3500,
  minExpensesPerDependant: 800,
  maxDti: 6,
};

export const LENDERS = [LENDER_A, LENDER_B, LENDER_C];

export const CASE_1: ClientInputs = {
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130_000,
  monthlyRentalIncome: 0,
  monthlyLivingExpenses: 2200,
  monthlyLoanRepayments: 0,
  loanBalances: 0,
  creditCardLimits: 10_000,
  loanTermYears: 30,
};

export const CASE_2: ClientInputs = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12_800,
  grossAnnualIncome: 160_000,
  monthlyRentalIncome: 2400,
  monthlyLivingExpenses: 4500,
  monthlyLoanRepayments: 650,
  loanBalances: 25_000,
  creditCardLimits: 15_000,
  loanTermYears: 30,
};

export const CASE_3: ClientInputs = {
  applicantType: 'single',
  dependants: 1,
  netMonthlyIncome: 4000,
  grossAnnualIncome: 65_000,
  monthlyRentalIncome: 0,
  monthlyLivingExpenses: 3000,
  monthlyLoanRepayments: 600,
  loanBalances: 20_000,
  creditCardLimits: 5000,
  loanTermYears: 30,
};
