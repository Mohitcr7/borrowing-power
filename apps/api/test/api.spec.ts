import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CASE_1, CASE_2, CASE_3, LENDER_A } from '../src/calculator/fixtures.js';
import { ADMIN_TOKEN, startTestApp } from './test-app.js';

let app: INestApplication;
const api = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await startTestApp();
});
afterAll(() => app?.close());

const maximums = (body: { results: { lenderName: string; maxBorrowing: number }[] }) =>
  Object.fromEntries(body.results.map((result) => [result.lenderName, result.maxBorrowing]));

describe('POST /api/calculations', () => {
  it.each([
    [CASE_1, { 'Lender A': 579_000, 'Lender B': 554_000, 'Lender C': 607_000 }],
    [CASE_2, { 'Lender A': 935_000, 'Lender B': 926_000, 'Lender C': 935_000 }],
    [CASE_3, { 'Lender A': 0, 'Lender B': 0, 'Lender C': 6000 }],
  ])('gives the reference amounts using the rules in the database', async (inputs, expected) => {
    const { body } = await api().post('/api/calculations').send(inputs).expect(200);
    expect(maximums(body)).toEqual(expected);
  });

  it('returns one message per bad field', async () => {
    const { body } = await api()
      .post('/api/calculations')
      .send({ ...CASE_1, dependants: -1, netMonthlyIncome: null })
      .expect(400);
    expect(body.fieldErrors).toEqual({
      dependants: "This can't be negative",
      netMonthlyIncome: 'Enter the income after tax, per month',
    });
  });

  it('answers malformed JSON with a 400', async () => {
    await api().post('/api/calculations').type('json').send('{"dependants":').expect(400);
  });
});

describe('/api/scenarios', () => {
  it('saves, lists, reopens, edits and deletes a scenario', async () => {
    const created = await api()
      .post('/api/scenarios')
      .send({ name: '  Nguyen family ', inputs: CASE_2 })
      .expect(201);
    expect(created.body).toMatchObject({ name: 'Nguyen family', inputs: CASE_2 });
    expect(maximums(created.body.comparison)['Lender B']).toBe(926_000);
    const url = `/api/scenarios/${created.body.id}`;

    expect((await api().get('/api/scenarios').expect(200)).body).toHaveLength(1);
    expect((await api().get(url).expect(200)).body).toEqual(created.body);

    const inputs = { ...CASE_2, creditCardLimits: 5000 };
    const edited = await api().put(url).send({ name: 'Nguyen, smaller card', inputs }).expect(200);
    expect(maximums(edited.body.comparison)['Lender B']).toBe(973_000);

    await api().delete(url).expect(204);
    await api().get(url).expect(404);
    await api().put(url).send({ name: 'Gone', inputs }).expect(404);
  });

  it('works out the results itself and refuses any the browser sends', async () => {
    await api()
      .post('/api/scenarios')
      .send({ name: 'Forged', inputs: CASE_1, comparison: { results: [] } })
      .expect(400);
  });

  it('needs a name, and an id that is a UUID', async () => {
    const { body } = await api().post('/api/scenarios').send({ name: ' ', inputs: CASE_1 }).expect(400);
    expect(body.fieldErrors).toEqual({ name: 'Name this scenario' });
    await api().get('/api/scenarios/1').expect(400);
  });
});

describe('/api/lenders', () => {
  const { id: _, ...rulesOfA } = LENDER_A;
  const lenderD = { ...rulesOfA, name: 'Lender D', maxDti: 8, minExpensesSingle: 1000 };

  it('a new lender is compared straight away, with no code change', async () => {
    const created = await api()
      .post('/api/lenders')
      .set('x-admin-token', ADMIN_TOKEN)
      .send(lenderD)
      .expect(201);
    const before = await api().post('/api/calculations').send(CASE_1).expect(200);
    expect(before.body.results).toHaveLength(4);
    expect(before.body.topLenderIds).toEqual([created.body.id]);

    const url = `/api/lenders/${created.body.id}`;
    await api().put(url).set('x-admin-token', ADMIN_TOKEN).send({ ...lenderD, maxDti: 1 }).expect(200);
    const after = await api().post('/api/calculations').send(CASE_1).expect(200);
    expect(maximums(after.body)['Lender D']).toBe(130_000);

    await api().delete(url).set('x-admin-token', ADMIN_TOKEN).expect(204);
    await api().delete(url).set('x-admin-token', ADMIN_TOKEN).expect(404);
  });

  it('refuses a duplicate name and impossible rules', async () => {
    const post = (body: object) => api().post('/api/lenders').set('x-admin-token', ADMIN_TOKEN).send(body);
    expect((await post(rulesOfA).expect(409)).body.fieldErrors.name).toContain('already');
    const bad = await post({ ...lenderD, rentalSharePct: 101, maxDti: 0 }).expect(400);
    expect(bad.body.fieldErrors).toEqual({
      rentalSharePct: 'Enter 100% or less',
      maxDti: 'Enter more than 0',
    });
  });

  it('only changes lenders for someone with the admin password', async () => {
    await api().post('/api/lenders').send(lenderD).expect(401);
    await api().post('/api/lenders').set('x-admin-token', 'wrong').send(lenderD).expect(401);
  });
});

it('GET /api/health checks the database', async () => {
  expect((await api().get('/api/health').expect(200)).body.status).toBe('ok');
});
