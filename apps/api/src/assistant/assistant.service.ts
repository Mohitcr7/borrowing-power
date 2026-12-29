import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ZodError } from 'zod';
import { AppConfig } from '../common/config.js';
import { LendersService } from '../lenders/lenders.service.js';
import type { AiCallRecord } from './ai-call.js';
import { AiCallLog } from './ai-call-log.service.js';
import type { Ask, AssistantAnswer } from './assistant.schema.js';
import { CALCULATOR_TOOLS, CalculatorTools, type ToolCalculation } from './calculator-tools.js';
import { findUnsupportedFigures } from './figure-check.js';
import { addUsage, NO_USAGE } from './pricing.js';
import { buildQuestion, PROMPT_VERSION, SYSTEM_PROMPT } from './prompt.js';

/** The whole question, tool calls and correction included, has to finish in this time. */
const DEADLINE_MS = 45_000;
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_MODEL_REQUESTS = 6;
/** Fair to mention in any answer: "rounded down to the nearest $1,000". */
const ROUNDING_STEP = 1000;

const REST_STILL_WORKS = 'The results and saved scenarios still work.';
const UNVERIFIED_ANSWER =
  "I couldn't match every figure in my answer to the calculator, so I haven't shown it. " +
  "The calculator's own figures are below. Asking the question another way may help.";
const REFUSED_ANSWER =
  "I can't help with that one. I can explain these results, or test a change to the client's inputs.";

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly client: Anthropic | undefined;

  constructor(
    private readonly config: AppConfig,
    private readonly lenders: LendersService,
    private readonly calls: AiCallLog,
  ) {
    if (config.anthropicApiKey) {
      this.client = new Anthropic({
        apiKey: config.anthropicApiKey,
        timeout: REQUEST_TIMEOUT_MS,
        maxRetries: 1,
      });
    }
  }

  async ask({ inputs, question, history }: Ask): Promise<AssistantAnswer> {
    if (!this.client) {
      throw new ServiceUnavailableException(`The assistant is switched off here. ${REST_STILL_WORKS}`);
    }
    if ((await this.calls.spentTodayUsd()) >= this.config.aiDailyBudgetUsd) {
      throw new ServiceUnavailableException(
        `The assistant has reached its limit for today. ${REST_STILL_WORKS}`,
      );
    }

    const tools = new CalculatorTools(inputs, await this.lenders.list());
    const messages: Anthropic.MessageParam[] = [
      ...history.flatMap((turn): Anthropic.MessageParam[] => [
        { role: 'user', content: turn.question },
        { role: 'assistant', content: turn.answer },
      ]),
      { role: 'user', content: buildQuestion(inputs, question) },
    ];
    const call: AiCallRecord = {
      promptVersion: PROMPT_VERSION,
      model: this.config.anthropicModel,
      outcome: 'answered',
      toolsCalled: [],
      modelRequests: 0,
      durationMs: 0,
      ...NO_USAGE,
    };
    const startedAt = Date.now();
    try {
      return await this.runConversation(this.client, messages, tools, [inputs, question, ROUNDING_STEP], call);
    } catch (error) {
      const timedOut =
        error instanceof Anthropic.APIUserAbortError ||
        error instanceof Anthropic.APIConnectionTimeoutError;
      call.outcome = timedOut ? 'timeout' : 'error';
      this.logFailure(error);
      throw new ServiceUnavailableException(
        `The assistant ${timedOut ? 'took too long to answer' : "isn't available right now"}. ` +
          `${REST_STILL_WORKS} Try again in a minute.`,
      );
    } finally {
      call.durationMs = Date.now() - startedAt;
      await this.calls.record(call);
    }
  }

  /**
   * Asks the model, runs the tools it wants, and repeats until it answers. The
   * answer is shown only if every figure in it came from the calculator, the
   * inputs or the question. The model gets one chance to correct itself.
   */
  private async runConversation(
    client: Anthropic,
    messages: Anthropic.MessageParam[],
    tools: CalculatorTools,
    figureSources: unknown[],
    call: AiCallRecord,
  ): Promise<AssistantAnswer> {
    const signal = AbortSignal.timeout(DEADLINE_MS);
    const calculations: ToolCalculation[] = [];
    const fallback = this.config.anthropicFallbackModel;

    while (call.modelRequests < MAX_MODEL_REQUESTS) {
      call.modelRequests += 1;
      const response = await client.messages.create(
        {
          model: this.config.anthropicModel,
          max_tokens: 8000,
          output_config: { effort: 'low' },
          cache_control: { type: 'ephemeral' },
          system: SYSTEM_PROMPT,
          tools: CALCULATOR_TOOLS,
          messages,
          // OpenRouter tries this model when the first is down or refuses. The SDK's types don't list the field.
          ...(fallback && { fallbacks: [{ model: fallback }] }),
        },
        { signal },
      );
      Object.assign(call, addUsage(call, response.usage), { model: response.model });

      if (response.stop_reason === 'refusal') {
        call.outcome = 'refused';
        return { answer: REFUSED_ANSWER, calculations: [] };
      }

      messages.push({ role: 'assistant', content: response.content });

      if (response.stop_reason === 'tool_use') {
        const results = response.content
          .filter((block) => block.type === 'tool_use')
          .map((block) => this.runTool(block, tools, figureSources, calculations, call));
        messages.push({ role: 'user', content: results });
        continue;
      }

      const answer = response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('')
        .trim();
      if (response.stop_reason !== 'end_turn' || !answer) {
        throw new Error(`The model stopped early: ${response.stop_reason}`);
      }

      const unsupported = findUnsupportedFigures(answer, figureSources);
      if (unsupported.length === 0) return { answer, calculations };
      if (call.outcome === 'corrected') break;
      call.outcome = 'corrected';
      messages.push({
        role: 'user',
        content:
          `These figures are not in any tool result: ${unsupported.join(', ')}. ` +
          'Answer the question again using only figures from the tools. Call a tool if you need one. ' +
          "Don't mention this check.",
      });
    }

    call.outcome = 'unverified';
    return { answer: UNVERIFIED_ANSWER, calculations };
  }

  /** Runs one tool call. Bad input goes back to the model as an error it can fix. */
  private runTool(
    block: Anthropic.ToolUseBlock,
    tools: CalculatorTools,
    figureSources: unknown[],
    calculations: ToolCalculation[],
    call: AiCallRecord,
  ): Anthropic.ToolResultBlockParam {
    call.toolsCalled.push(block.name);
    try {
      const { output, calculations: worked } = tools.run(block.name, block.input);
      figureSources.push(output);
      calculations.push(...worked);
      return { type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(output) };
    } catch (error) {
      if (!(error instanceof ZodError)) throw error;
      const content = error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('\n');
      return { type: 'tool_result', tool_use_id: block.id, content, is_error: true };
    }
  }

  /** The error's type and status only. Its message and headers could carry the key or client data. */
  private logFailure(error: unknown) {
    this.logger.error({
      event: 'assistant_failed',
      error: error instanceof Error ? error.constructor.name : 'unknown',
      status: error instanceof Anthropic.APIError ? error.status : undefined,
      requestId: error instanceof Anthropic.APIError ? error.requestID : undefined,
    });
  }
}
