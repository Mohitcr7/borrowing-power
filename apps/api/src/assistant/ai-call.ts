import type { TokenUsage } from './pricing.js';

export interface AiCallRecord extends TokenUsage {
  promptVersion: string;
  model: string;
  /** `error` and `timeout` are outages; `unverified` means the figure check failed twice. */
  outcome: 'answered' | 'corrected' | 'unverified' | 'refused' | 'timeout' | 'error';
  toolsCalled: string[];
  modelRequests: number;
  durationMs: number;
}

export interface AiCallSummary {
  spentTodayUsd: number;
  calls: (AiCallRecord & { id: string; createdAt: string; costUsd: number })[];
}
