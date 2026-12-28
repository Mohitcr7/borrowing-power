import type { ClientInputs } from 'api/contracts';
import { cents, number, parseTyped } from './format';
import type { DraftInputs } from './api';

type NumberField = Exclude<keyof ClientInputs, 'applicantType'>;

interface Field {
  name: NumberField;
  label: string;
  hint?: string;
  isMoney: boolean;
  unit: string;
}

export const FIELD_GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: 'Household',
    fields: [{ name: 'dependants', label: 'Dependants', isMoney: false, unit: 'people' }],
  },
  {
    title: 'Income',
    fields: [
      {
        name: 'netMonthlyIncome',
        label: 'Income after tax',
        hint: 'All applicants',
        isMoney: true,
        unit: 'a month',
      },
      {
        name: 'grossAnnualIncome',
        label: 'Income before tax',
        hint: 'All applicants',
        isMoney: true,
        unit: 'a year',
      },
      {
        name: 'monthlyRentalIncome',
        label: 'Rent from investment properties',
        isMoney: true,
        unit: 'a month',
      },
    ],
  },
  {
    title: 'Spending and debts',
    fields: [
      { name: 'monthlyLivingExpenses', label: 'Declared living expenses', isMoney: true, unit: 'a month' },
      {
        name: 'monthlyLoanRepayments',
        label: 'Existing loan repayments',
        hint: 'Car, personal and other home loans',
        isMoney: true,
        unit: 'a month',
      },
      { name: 'loanBalances', label: 'Existing loan balances', isMoney: true, unit: 'in total' },
      { name: 'creditCardLimits', label: 'Credit card limits', isMoney: true, unit: 'in total' },
    ],
  },
  {
    title: 'New loan',
    fields: [{ name: 'loanTermYears', label: 'Loan term', isMoney: false, unit: 'years' }],
  },
];

const FIELDS = FIELD_GROUPS.flatMap((group) => group.fields);

export const fieldLabel = (name: string) =>
  name === 'applicantType' ? 'Applicants' : (FIELDS.find((field) => field.name === name)?.label ?? name);

export function fieldValue(name: string, value: number | string): string {
  if (typeof value === 'string') return value === 'single' ? 'Single' : 'Couple';
  return FIELDS.find((field) => field.name === name)?.isMoney ? cents(value).replace(/\.00$/, '') : number(value);
}

/** What is in the form's boxes: text, so "12." and "" survive while someone types. */
export type FormValues = Record<NumberField, string> & { applicantType: ClientInputs['applicantType'] };

export function toFormValues(inputs: ClientInputs): FormValues {
  const entries = FIELDS.map(({ name }) => [name, number(inputs[name])]);
  return { applicantType: inputs.applicantType, ...Object.fromEntries(entries) };
}

export function toDraftInputs(values: FormValues): DraftInputs {
  const entries = FIELDS.map(({ name }) => [name, parseTyped(values[name])]);
  return { applicantType: values.applicantType, ...Object.fromEntries(entries) };
}

/** Whether typed inputs are the same as a set the API accepted. */
export const sameInputs = (a: ClientInputs, b: DraftInputs) =>
  (Object.keys(a) as (keyof ClientInputs)[]).every((key) => a[key] === b[key]);

/** The brief's second reference client, so the first screen shows a real comparison. */
export const EXAMPLE_CLIENT: ClientInputs = {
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

export const BLANK_FORM: FormValues = {
  applicantType: 'single',
  dependants: '0',
  netMonthlyIncome: '',
  grossAnnualIncome: '',
  monthlyRentalIncome: '0',
  monthlyLivingExpenses: '',
  monthlyLoanRepayments: '0',
  loanBalances: '0',
  creditCardLimits: '0',
  loanTermYears: '30',
};
