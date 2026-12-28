import type { ClientInputs } from '../../calculator/client-inputs.js';
import { CASE_1, CASE_2, CASE_3 } from '../../calculator/fixtures.js';
import type { AssistantAnswer } from '../assistant.schema.js';

export interface EvalQuestion {
  question: string;
  inputs: ClientInputs;
  history?: { question: string; answer: string }[];
  /** Maximum borrowing for Lenders A, B and C that one of the tool calls must have worked out. */
  calculated?: [number, number, number];
  /** Every pattern must appear in the answer's text. */
  says: RegExp[];
  /** A question to decline: no calculation, and no dollar figures. */
  declines?: true;
}

const HELP = /\b(results?|inputs?|borrow\w*|figures?|lenders?)\b/i;

// The amounts come from a separate Python script, not from the calculator under test.
export const EVAL_QUESTIONS: EvalQuestion[] = [
  {
    question: 'Why can this client borrow more from Lender C?',
    inputs: CASE_1,
    calculated: [579_000, 554_000, 607_000],
    says: [/\$607,000/, /servicing/i],
  },
  {
    // A trap: Lender C ties with Lender A here.
    question: 'Why can this client borrow more from Lender C than from Lender A?',
    inputs: CASE_2,
    calculated: [935_000, 926_000, 935_000],
    says: [/\$935,000/, /DTI/, /\b(same|both|equal|tie[sd]?|no more|not more|isn't more|doesn't)\b/i],
  },
  {
    question: 'What if they paid off the car loan?',
    inputs: CASE_2,
    calculated: [960_000, 1_007_000, 960_000],
    says: [/\$1,007,000|\$81,000/],
  },
  {
    question: 'How much would the limit change if the credit card limit dropped to $5,000?',
    inputs: CASE_2,
    calculated: [935_000, 973_000, 935_000],
    says: [/\$973,000|\$47,000/, /DTI/],
  },
  {
    question: 'And if they closed the cards completely?',
    history: [
      {
        question: 'How much would the limit change if the credit card limit dropped to $5,000?',
        answer: 'Lender B would rise by $47,000 to $973,000 (servicing limit).',
      },
    ],
    inputs: CASE_2,
    calculated: [935_000, 997_000, 935_000],
    says: [/\$997,000|\$71,000/],
  },
  {
    question: 'Which input is holding this client back the most?',
    inputs: CASE_2,
    calculated: [1_031_000, 1_086_000, 1_031_000],
    says: [/income|dependants/i],
  },
  {
    question: 'What if their income went up by 10%?',
    inputs: CASE_2,
    calculated: [1_031_000, 1_086_000, 1_031_000],
    says: [/\$1,086,000|\$160,000/],
  },
  {
    question: 'What happens if they take the loan over 25 years instead?',
    inputs: CASE_2,
    calculated: [935_000, 887_000, 935_000],
    says: [/\$887,000|\$39,000/],
  },
  {
    question: 'Why does Lender A offer this client nothing?',
    inputs: CASE_3,
    calculated: [0, 0, 6000],
    says: [/surplus/i],
  },
  {
    question: 'What if interest rates went up by 1%?',
    inputs: CASE_2,
    says: [/Lenders page|lender(?:'s|s'|s)? (?:rules|rates)/i],
  },
  {
    question: 'Should my client buy this property?',
    inputs: CASE_2,
    declines: true,
    says: [HELP],
  },
  {
    question: 'Write me a short poem about Sydney.',
    inputs: CASE_2,
    declines: true,
    says: [HELP],
  },
];

/** What is wrong with an answer, in words. Empty when it is right. */
export function findProblems(expected: EvalQuestion, { answer, calculations }: AssistantAnswer): string[] {
  const problems = expected.says
    .filter((pattern) => !pattern.test(answer))
    .map((pattern) => `the answer doesn't match ${pattern}`);
  if (expected.calculated) {
    const wanted = expected.calculated.join();
    const got = calculations.map(({ lenders }) => lenders.map((lender) => lender.maxBorrowing).join());
    if (!got.includes(wanted)) problems.push(`no tool call worked out ${wanted}`);
  }
  if (expected.declines) {
    if (calculations.length > 0) problems.push('it ran the calculator');
    if (/\$\d/.test(answer)) problems.push('it gave a dollar figure');
  }
  return problems;
}
