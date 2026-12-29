import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CASE_2 } from '../src/calculator/fixtures.js';
import { PrismaService } from '../src/common/prisma.service.js';
import { startFakeAnthropic } from './fake-anthropic.js';
import { ADMIN_TOKEN, startTestApp } from './test-app.js';

const API_KEY = 'sk-ant-test-secret';
const NO_CHANGES = { tool: 'calculate_borrowing_power', input: { changes: [] } };

let app: INestApplication;
let model: Awaited<ReturnType<typeof startFakeAnthropic>>;

const ask = (question = 'Which lender offers the most?', extra: object = {}) =>
  request(app.getHttpServer())
    .post('/api/assistant/questions')
    .send({ inputs: CASE_2, question, ...extra });
const lastCall = () => app.get(PrismaService).aiCall.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });

beforeAll(async () => {
  model = await startFakeAnthropic();
  vi.stubEnv('ANTHROPIC_BASE_URL', model.url);
  app = await startTestApp({ ANTHROPIC_API_KEY: API_KEY, AI_DAILY_BUDGET_USD: '1' });
});
beforeEach(() => app.get(PrismaService).aiCall.deleteMany());
afterAll(async () => {
  await app?.close();
  model.close();
  vi.unstubAllEnvs();
});

describe('POST /api/assistant/questions', () => {
  it('answers from the calculator, and returns the working beside the answer', async () => {
    model.script(NO_CHANGES, { text: 'Lender A and Lender C: $935,000 (DTI limit).' });
    const { body } = await ask().expect(200);
    expect(body.answer).toContain('$935,000');
    expect(body.calculations[0].lenders[1]).toMatchObject({ lender: 'Lender B', maxBorrowing: 926_000 });
    expect(JSON.stringify(model.requests[1]!.messages.at(-1))).toContain('tool_result');
    expect(model.requests[0]!.fallbacks).toBeUndefined();

    expect(await lastCall()).toMatchObject({
      outcome: 'answered',
      toolsCalled: ['calculate_borrowing_power'],
      modelRequests: 2,
      inputTokens: 2000,
      outputTokens: 200,
    });
    expect((await lastCall()).costUsd.toNumber()).toBe(0.012);
  });

  it('sends back an answer with a made-up figure, and shows the corrected one', async () => {
    model.script(NO_CHANGES, { text: 'Lender A offers $940,000.' }, { text: 'Lender A offers $935,000.' });
    const { body } = await ask().expect(200);
    expect(body.answer).toBe('Lender A offers $935,000.');
    expect(JSON.stringify(model.requests[2]!.messages.at(-1))).toContain('$940,000');
    expect((await lastCall()).outcome).toBe('corrected');
  });

  it('never shows a figure that fails the check twice', async () => {
    model.script(NO_CHANGES, { text: 'It is $940,000.' }, { text: 'It is $941,000.' });
    const { body } = await ask().expect(200);
    expect(body.answer).not.toMatch(/\$94/);
    expect(body.calculations).toHaveLength(1);
    expect((await lastCall()).outcome).toBe('unverified');
  });

  it('rejects a figure given without calling the calculator', async () => {
    model.script({ text: 'Lender A: $935,000.' }, NO_CHANGES, { text: 'Lender A: $935,000.' });
    await ask().expect(200);
    expect(model.requests).toHaveLength(3);
  });

  it('lets the model fix a tool call the calculator refused', async () => {
    const tooMuch = { changes: [{ input: 'loanBalances', operation: 'decrease_by', value: 99_000 }] };
    model.script({ tool: 'calculate_borrowing_power', input: tooMuch }, NO_CHANGES, { text: 'No change.' });
    await ask().expect(200);
    expect(JSON.stringify(model.requests[1]!.messages.at(-1))).toContain("This can't be negative");
  });

  it('stops a model that never stops calling tools', async () => {
    model.script(...Array.from({ length: 10 }, () => NO_CHANGES));
    await ask().expect(200);
    expect(model.requests).toHaveLength(6);
  });

  it('passes earlier turns along, so follow-up questions make sense', async () => {
    model.script({ text: 'I can only explain these results.' });
    await ask('And then?', { history: [{ question: 'First?', answer: 'Yes.' }] }).expect(200);
    expect(model.requests[0]!.messages.slice(0, 2)).toEqual([
      { role: 'user', content: 'First?' },
      { role: 'assistant', content: 'Yes.' },
    ]);
  });

  it('refuses an empty or very long question before calling the model', async () => {
    model.script();
    await ask(' ').expect(400);
    await ask('x'.repeat(501)).expect(400);
    expect(model.requests).toHaveLength(0);
  });
});

describe('when the model is down', () => {
  it('says so clearly, keeps the calculator working, and never prints the key', async () => {
    const logged: unknown[] = [];
    const capture = (...entry: unknown[]) => logged.push(entry);
    app.useLogger({ log: capture, error: capture, warn: capture });
    model.script({ status: 401 });
    const { body } = await ask().expect(503);
    app.useLogger(false);

    expect(body.message).toBe(
      "The assistant isn't available right now. The results and saved scenarios still work. Try again in a minute.",
    );
    expect(JSON.stringify(logged)).toContain('assistant_failed');
    expect(JSON.stringify([logged, body])).not.toContain(API_KEY);
    expect((await lastCall()).outcome).toBe('error');
    await request(app.getHttpServer()).post('/api/calculations').send(CASE_2).expect(200);
  });

  it('gives up on a model that hangs', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    model.script({ hang: true });
    const { body } = await ask().expect(503);
    timeout.mockRestore();
    expect(body.message).toContain('took too long');
    expect((await lastCall()).outcome).toBe('timeout');
  });
});

describe('spending', () => {
  it("stops at the day's budget, without calling the model", async () => {
    const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    const row = { promptVersion: 'x', model: 'x', outcome: 'answered', modelRequests: 1, durationMs: 1, ...usage };
    await app.get(PrismaService).aiCall.create({ data: { ...row, costUsd: 1 } });
    model.script({ text: 'Hello' });
    const { body } = await ask().expect(503);
    expect(body.message).toContain('reached its limit for today');
    expect(model.requests).toHaveLength(0);
  });

  it('shows the call log only to an admin', async () => {
    const calls = () => request(app.getHttpServer()).get('/api/assistant/calls');
    await calls().expect(401);
    const { body } = await calls().set('x-admin-token', ADMIN_TOKEN).expect(200);
    expect(body).toEqual({ spentTodayUsd: 0, calls: [] });
  });
});

it('names the backup model when one is set, and logs the model that answered', async () => {
  const backup = 'backup/model:free';
  const withBackup = await startTestApp({ ANTHROPIC_API_KEY: API_KEY, ANTHROPIC_FALLBACK_MODEL: backup });
  model.script({ text: 'Lender rules differ.', model: backup });
  await request(withBackup.getHttpServer())
    .post('/api/assistant/questions')
    .send({ inputs: CASE_2, question: 'Why?' })
    .expect(200);
  expect(model.requests[0]!.fallbacks).toEqual([{ model: backup }]);
  const logged = await lastCall();
  expect([logged.model, logged.costUsd.toNumber()]).toEqual([backup, 0]);
  await withBackup.close();
});

it('says it is switched off when the server has no key', async () => {
  const withoutKey = await startTestApp();
  const { body } = await request(withoutKey.getHttpServer())
    .post('/api/assistant/questions')
    .send({ inputs: CASE_2, question: 'Hi' })
    .expect(503);
  expect(body.message).toContain('switched off');
  await withoutKey.close();
});
