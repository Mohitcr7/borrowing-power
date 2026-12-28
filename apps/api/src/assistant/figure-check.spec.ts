import { describe, expect, it } from 'vitest';
import { findUnsupportedFigures } from './figure-check.js';

const sources = [
  { maxBorrowing: 935_000, monthlyRepayment: 5660.01, surplus: -150, rates: { buffer: 3, card: 3.8 }, maxDti: 6 },
  'What if the card limit dropped to $5k?',
];
const check = (answer: string) => findUnsupportedFigures(answer, sources);

describe('findUnsupportedFigures', () => {
  it.each([
    'Lender C: $935,000 (DTI limit), repaid at $5,660.01 a month.',
    'About $5,660 a month, and $935k in total.',
    'The surplus is -$150, with a 3% buffer, 3.8% of card limits and a 6x DTI cap.',
    'With the limit at $5,000, both of the 2 lenders over 30 years stay the same.',
    'I can only explain these results.',
  ])('accepts %s', (answer) => {
    expect(check(answer)).toEqual([]);
  });

  it.each([
    ['That is $9,000 more.', '$9,000'],
    ['Lender C: $936,000 (DTI limit).', '$936,000'],
    ['About $0.9m.', '$0.9m'],
    ['A 4% card commitment.', '4%'],
    ['A 7x DTI cap.', '7x'],
    ['Repayments of 5661.50.', '5661.50'],
  ])('rejects the made-up figure in %s', (answer, figure) => {
    expect(check(answer)).toEqual([figure]);
  });
});
