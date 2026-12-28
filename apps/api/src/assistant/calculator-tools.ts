import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { compareLenders, type LenderRules, type LimitApplied } from '../calculator/calculator.js';
import type { ClientInputs } from '../calculator/client-inputs.js';
import {
  applyChanges,
  type ChangedInput,
  type InputChanges,
  inputChangesSchema,
  listChangedInputs,
} from './input-changes.js';

/** What one tool call worked out. The browser shows this under the answer, as it is. */
export interface ToolCalculation {
  title: string;
  changedInputs: ChangedInput[];
  lenders: {
    lender: string;
    maxBorrowing: number;
    limitApplied: LimitApplied;
    monthlyRepayment: number;
    /** Compared with the client's current inputs. */
    changeInMaxBorrowing: number;
  }[];
}

interface ToolOutcome {
  /** Sent to the model as JSON. */
  output: unknown;
  calculations: ToolCalculation[];
}

const jsonSchema = (schema: z.ZodType) => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema);
  return rest as Anthropic.Tool.InputSchema;
};

export const CALCULATOR_TOOLS: Anthropic.Tool[] = [
  {
    name: 'calculate_borrowing_power',
    description:
      "Runs the borrowing calculator for every lender, on the client's current inputs with any changes you list. " +
      'Returns the maximum borrowing, the limit that applied, the repayment, the full working, how each figure ' +
      "differs from the client's current result, and the lender rules. Use it for every question about amounts, " +
      'including why lenders differ (send no changes) and what-if questions (send the changes).',
    input_schema: jsonSchema(inputChangesSchema),
  },
  {
    name: 'rank_limiting_inputs',
    description:
      'Tests what each input costs this client, one at a time, and ranks them by how much more the client could ' +
      'borrow from the most generous lender. Use it when asked what is holding the client back, or what would help most.',
    input_schema: jsonSchema(z.strictObject({})),
  },
];

/** Digits in a UUID would count as figures the model may quote. */
const withoutId = (lender: LenderRules | undefined) => lender && { ...lender, id: undefined };

/** The brief's question "which input is holding this client back?", as fixed tests, so the answer is repeatable. */
const IMPACT_TESTS: { title: string; clientCanChange: boolean; what: InputChanges }[] = [
  {
    title: 'Income 10% higher, before and after tax',
    clientCanChange: true,
    what: {
      changes: [
        { input: 'netMonthlyIncome', operation: 'increase_by_percent', value: 10 },
        { input: 'grossAnnualIncome', operation: 'increase_by_percent', value: 10 },
      ],
    },
  },
  {
    title: 'Existing loans paid off',
    clientCanChange: true,
    what: {
      changes: [
        { input: 'monthlyLoanRepayments', operation: 'set', value: 0 },
        { input: 'loanBalances', operation: 'set', value: 0 },
      ],
    },
  },
  {
    title: 'Credit cards closed',
    clientCanChange: true,
    what: { changes: [{ input: 'creditCardLimits', operation: 'set', value: 0 }] },
  },
  {
    title: "Living expenses at each lender's minimum",
    clientCanChange: true,
    what: { changes: [{ input: 'monthlyLivingExpenses', operation: 'set', value: 0 }] },
  },
  {
    title: 'No dependants',
    clientCanChange: false,
    what: { changes: [{ input: 'dependants', operation: 'set', value: 0 }] },
  },
];

/** The calculator, as the model sees it, for one client. */
export class CalculatorTools {
  private readonly current;

  constructor(
    private readonly inputs: ClientInputs,
    private readonly lenders: LenderRules[],
  ) {
    this.current = compareLenders(inputs, lenders);
  }

  /** Throws a ZodError when the model sends something the calculator can't accept. */
  run(name: string, input: unknown): ToolOutcome {
    if (name === 'calculate_borrowing_power') return this.calculate(inputChangesSchema.parse(input));
    if (name === 'rank_limiting_inputs') return this.rankInputs();
    throw new Error(`Unknown tool: ${name}`);
  }

  private calculate(what: InputChanges): ToolOutcome {
    const { inputs, comparison, calculation } = this.whatIf(what);
    const highest = Math.max(...comparison.results.map((result) => result.maxBorrowing));
    return {
      calculations: [calculation],
      output: {
        inputsUsed: inputs,
        changedInputs: calculation.changedInputs,
        lenders: comparison.results.map((result, index) => ({
          lender: result.lenderName,
          maxBorrowing: result.maxBorrowing,
          offersTheMost: comparison.topLenderIds.includes(result.lenderId),
          amountBelowTheHighest: highest - result.maxBorrowing,
          limitApplied: result.limitApplied,
          monthlyRepayment: result.monthlyRepayment,
          currentMaxBorrowing: this.current.results[index]?.maxBorrowing,
          changeInMaxBorrowing: calculation.lenders[index]?.changeInMaxBorrowing,
          working: result.breakdown,
          rules: withoutId(this.lenders[index]),
        })),
      },
    };
  }

  private rankInputs(): ToolOutcome {
    const highestNow = Math.max(0, ...this.current.results.map((result) => result.maxBorrowing));
    const tests = IMPACT_TESTS.map(({ title, clientCanChange, what }) => {
      const { calculation } = this.whatIf(what, title);
      const highest = Math.max(0, ...calculation.lenders.map((lender) => lender.maxBorrowing));
      return { title, clientCanChange, calculation, gainInHighestOffer: highest - highestNow };
    })
      // An input the client doesn't have, such as a loan, costs them nothing.
      .filter(({ calculation }) => calculation.changedInputs.length > 0)
      .sort((a, b) => b.gainInHighestOffer - a.gainInHighestOffer);
    return {
      calculations: tests.map(({ calculation }) => calculation),
      output: {
        highestOfferNow: highestNow,
        limitsNow: this.current.results.map((result) => ({
          lender: result.lenderName,
          maxBorrowing: result.maxBorrowing,
          limitApplied: result.limitApplied,
          servicingLimit: result.breakdown.servicingLimit,
          dtiLimit: result.breakdown.dtiLimit,
        })),
        testsFromBiggestGain: tests.map(({ calculation, ...test }) => ({
          ...test,
          changedInputs: calculation.changedInputs,
          lenders: calculation.lenders,
        })),
      },
    };
  }

  private whatIf(what: InputChanges, title?: string) {
    const inputs = applyChanges(this.inputs, what);
    const comparison = compareLenders(inputs, this.lenders);
    const changedInputs = listChangedInputs(this.inputs, inputs);
    const calculation: ToolCalculation = {
      title: title ?? (changedInputs.length ? 'With this change' : 'Current inputs'),
      changedInputs,
      lenders: comparison.results.map((result, index) => ({
        lender: result.lenderName,
        maxBorrowing: result.maxBorrowing,
        limitApplied: result.limitApplied,
        monthlyRepayment: result.monthlyRepayment,
        changeInMaxBorrowing: result.maxBorrowing - (this.current.results[index]?.maxBorrowing ?? 0),
      })),
    };
    return { inputs, comparison, calculation };
  }
}
