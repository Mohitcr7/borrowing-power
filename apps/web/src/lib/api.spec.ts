import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from './api';

const answers = (...responses: Response[]) => {
  const fetch = vi.fn(async () => responses.shift());
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const wakingPage = () => new Response('<html>Starting…</html>', { status: 503 });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('sends the request again while the host is waking the API', async () => {
  const fetch = answers(wakingPage(), wakingPage(), Response.json([]));
  const result = api.listScenarios();
  await vi.runAllTimersAsync();
  expect(await result).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("shows the API's own refusal at once, field by field", async () => {
  const body = { message: 'Some details need fixing.', fieldErrors: { name: 'Enter a name' } };
  const fetch = answers(Response.json(body, { status: 400 }));
  await expect(api.listScenarios()).rejects.toMatchObject({ status: 400, ...body });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('hides the wording of unexpected server errors', async () => {
  answers(Response.json({ message: 'relation "Lender" does not exist' }, { status: 500 }));
  await expect(api.listScenarios()).rejects.toThrow("Can't reach the server");
});
