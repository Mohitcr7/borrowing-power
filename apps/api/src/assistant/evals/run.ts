/**
 * Asks the real model every question in questions.ts and reports how many it
 * gets right. Costs a few cents. Run it with `pnpm eval`, and try another model
 * with `ANTHROPIC_MODEL=claude-haiku-5-5 pnpm eval`.
 */
import { LENDERS } from '../../calculator/fixtures.js';
import { AppConfig } from '../../common/config.js';
import type { LendersService } from '../../lenders/lenders.service.js';
import type { AiCallRecord } from '../ai-call.js';
import type { AiCallLog } from '../ai-call-log.service.js';
import { AssistantService } from '../assistant.service.js';
import { costInUsd } from '../pricing.js';
import { PROMPT_VERSION } from '../prompt.js';
import { EVAL_QUESTIONS, findProblems } from './questions.js';

const config = new AppConfig({ ...process.env, DATABASE_URL: 'not used' });
if (!config.anthropicApiKey) {
  console.error('Set ANTHROPIC_API_KEY in apps/api/.env first.');
  process.exit(1);
}

// The brief's lenders and a log in memory, so an edited database can't change the score.
const calls: AiCallRecord[] = [];
const lenders = { list: async () => LENDERS } as LendersService;
const log = {
  spentTodayUsd: async () => 0,
  record: async (call: AiCallRecord) => void calls.push(call),
} as unknown as AiCallLog;
const assistant = new AssistantService(config, lenders, log);

// One at a time, because OpenRouter's free models allow 20 requests a minute.
const outcomes = [];
for (const expected of EVAL_QUESTIONS) {
  try {
    const { inputs, question, history = [] } = expected;
    const response = await assistant.ask({ inputs, question, history });
    outcomes.push({ expected, answer: response.answer, problems: findProblems(expected, response) });
  } catch (error) {
    outcomes.push({ expected, answer: '', problems: [error instanceof Error ? error.message : 'failed'] });
  }
}

for (const { expected, answer, problems } of outcomes) {
  console.log(`\n${problems.length ? 'WRONG' : 'right'}  ${expected.question}\n       ${answer}`);
  for (const problem of problems) console.log(`       - ${problem}`);
}

const right = outcomes.filter(({ problems }) => problems.length === 0).length;
const seconds = calls.map((call) => call.durationMs / 1000).sort((a, b) => a - b);
const cost = calls.reduce((total, call) => total + costInUsd(call.model, call), 0);
console.log(`\n${right} of ${outcomes.length} right`);
console.log(
  `${config.anthropicModel}, prompt ${PROMPT_VERSION}, $${cost.toFixed(3)}, ` +
    `middle answer ${seconds[Math.floor(seconds.length / 2)]?.toFixed(1)} s, slowest ${seconds.at(-1)?.toFixed(1)} s, ` +
    `${calls.filter((call) => call.outcome === 'corrected').length} corrected, ` +
    `${calls.filter((call) => call.outcome === 'unverified').length} unverified`,
);
