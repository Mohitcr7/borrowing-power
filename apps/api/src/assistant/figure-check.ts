/** `$935,000`, `9.09%`, `6x`, `$1.2m`, `5486.52`. */
const FIGURE =
  /(?<currency>\$)?\s?(?<digits>\d[\d,]*(?:\.\d+)?)\s?(?<unit>%|per ?cent\b|×|x\b|times\b|k\b|m\b|thousand\b|million\b)?/gi;

const MULTIPLIERS: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6 };

interface Figure {
  text: string;
  value: number;
  isMoney: boolean;
}

/** Figures worth checking. Small bare numbers ("two lenders", "30 years") are ordinary words. */
function findFigures(text: string): Figure[] {
  return [...text.matchAll(FIGURE)].flatMap((match) => {
    const { currency, digits = '', unit = '' } = match.groups ?? {};
    const value = Number(digits.replaceAll(',', '')) * (MULTIPLIERS[unit.toLowerCase()] ?? 1);
    const isWorthChecking = currency || unit || value >= 1000 || digits.includes('.');
    return isWorthChecking ? [{ text: match[0].trim(), value, isMoney: Boolean(currency) }] : [];
  });
}

function collectNumbers(source: unknown, into: Set<number>): Set<number> {
  if (typeof source === 'number') into.add(Math.abs(source));
  else if (typeof source === 'string') for (const { value } of findFigures(source)) into.add(value);
  else if (source && typeof source === 'object') {
    for (const value of Object.values(source)) collectNumbers(value, into);
  }
  return into;
}

/**
 * The figures in an answer that none of the sources contain. The sources are the
 * calculator's output, the client's inputs and the question, so anything left is
 * a number the model made up or worked out itself.
 *
 * It checks that a figure is real, not that it is beside the right lender. The
 * calculator's own table under each answer covers that.
 */
export function findUnsupportedFigures(answer: string, sources: unknown[]): string[] {
  const supported = [...collectNumbers(sources, new Set())];
  return findFigures(answer)
    .filter(({ text, value, isMoney }) => {
      // "$3,505" is a fair way to say $3,504.97. "4%" is not a fair way to say 3.8%.
      const tolerance = isMoney && !text.includes('.') ? 0.5 : 0.005;
      return !supported.some((number) => Math.abs(number - value) <= tolerance);
    })
    .map(({ text }) => text);
}
