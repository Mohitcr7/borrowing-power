import type Anthropic from '@anthropic-ai/sdk';

interface Price {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** US dollars per million tokens, from Anthropic's price list in December 2026. */
const PRICES: Record<string, Price> = {
  'claude-opus-5-6': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-6': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

/** For a model that is not listed: high, so the daily budget stops too early and never too late. */
const UNKNOWN_MODEL: Price = { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 };

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export const NO_USAGE: TokenUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

export const addUsage = (total: TokenUsage, usage: Anthropic.Usage): TokenUsage => ({
  inputTokens: total.inputTokens + usage.input_tokens,
  outputTokens: total.outputTokens + usage.output_tokens,
  cacheReadTokens: total.cacheReadTokens + (usage.cache_read_input_tokens ?? 0),
  cacheWriteTokens: total.cacheWriteTokens + (usage.cache_creation_input_tokens ?? 0),
});

export function costInUsd(model: string, usage: TokenUsage): number {
  if (model.endsWith(':free')) return 0; // OpenRouter's free models
  const price = PRICES[model] ?? UNKNOWN_MODEL;
  return (
    (usage.inputTokens * price.input +
      usage.outputTokens * price.output +
      usage.cacheReadTokens * price.cacheRead +
      usage.cacheWriteTokens * price.cacheWrite) /
    1_000_000
  );
}
