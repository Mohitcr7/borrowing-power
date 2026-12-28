import type { LimitApplied } from 'api/contracts';

const wholeDollars = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});
const dollarsAndCents = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const plainNumber = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 3 });

/** $935,000. Cents are dropped, not rounded up, so a limit never looks higher than it is. */
export const dollars = (value: number) => wholeDollars.format(Math.trunc(value));

/** $5,660.01 */
export const cents = (value: number) => dollarsAndCents.format(value);

/** +$25,000, -$39,000 or "no change" */
export const change = (value: number) =>
  value === 0 ? 'no change' : `${value > 0 ? '+' : '-'}${dollars(Math.abs(value))}`;

export const number = (value: number) => plainNumber.format(value);

export const limitName = (limit: LimitApplied) => (limit === 'DTI' ? 'DTI' : 'Servicing');

/** "Lender A", "Lender A and Lender C", "Lender A, Lender B and Lender C" */
export const joinNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * What someone typed, as the API should receive it: "$12,800" is 12800 and an
 * empty box is null. Anything else goes through as text for the API to refuse.
 */
export function parseTyped(text: string): number | string | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '') return null;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : text;
}

/** Puts the commas back once someone leaves a box. Leaves anything unusual alone. */
export function tidyTyped(text: string): string {
  const parsed = parseTyped(text);
  return typeof parsed === 'number' ? number(parsed) : text;
}
