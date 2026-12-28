import type {
  AiCallSummary,
  AssistantAnswer,
  Calculation,
  ClientInputs,
  LenderRules,
  LenderRulesInput,
  SavedScenario,
} from 'api/contracts';

const WAKE_RETRY_MS = 3000;
const WAKE_ATTEMPTS = 30;
const UNREACHABLE = "Can't reach the server. Check your connection and try again.";

/** A request that failed, with a message fit to show and any per-field messages. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface Options {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  adminToken?: string;
}

async function call<T>(path: string, { method = 'GET', body, signal, adminToken }: Options = {}): Promise<T> {
  const request: RequestInit = {
    method,
    signal,
    headers: {
      ...(body !== undefined && { 'content-type': 'application/json' }),
      ...(adminToken !== undefined && { 'x-admin-token': adminToken }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  let response: Response;
  let data;
  for (let attempt = 1; ; attempt++) {
    try {
      response = await fetch(`/api${path}`, request);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(UNREACHABLE, 0);
    }
    if (response.status === 204) return undefined as T;
    data = await response.json().catch(() => null);
    // The API always answers in JSON. Anything else came from the host while it wakes the
    // API, so the request was never handled and it is safe to send again.
    const isWaking = data === null && [200, 502, 503].includes(response.status);
    if (!isWaking || attempt === WAKE_ATTEMPTS) break;
    await new Promise((resolve) => setTimeout(resolve, WAKE_RETRY_MS));
  }
  if (response.ok && data) return data as T;
  // Below 500 the API wrote the message for people. It does for 503 too.
  const isReadable = response.status < 500 || response.status === 503;
  const message = isReadable && typeof data?.message === 'string' ? data.message : UNREACHABLE;
  throw new ApiError(message, response.status, data?.fieldErrors);
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : UNREACHABLE);

/** Inputs as typed. The API decides whether they are valid, so there is one set of rules. */
export type DraftInputs = Record<keyof ClientInputs, unknown>;

export interface ChatTurn {
  question: string;
  answer: string;
}

export const api = {
  calculate: (inputs: DraftInputs, signal: AbortSignal) =>
    call<Calculation>('/calculations', { method: 'POST', body: inputs, signal }),

  listScenarios: () => call<SavedScenario[]>('/scenarios'),
  getScenario: (id: string) => call<SavedScenario>(`/scenarios/${encodeURIComponent(id)}`),
  createScenario: (name: string, inputs: DraftInputs) =>
    call<SavedScenario>('/scenarios', { method: 'POST', body: { name, inputs } }),
  updateScenario: (id: string, name: string, inputs: DraftInputs) =>
    call<SavedScenario>(`/scenarios/${id}`, { method: 'PUT', body: { name, inputs } }),
  deleteScenario: (id: string) => call<void>(`/scenarios/${id}`, { method: 'DELETE' }),

  ask: (inputs: ClientInputs, question: string, history: ChatTurn[]) =>
    call<AssistantAnswer>('/assistant/questions', { method: 'POST', body: { inputs, question, history } }),

  listLenders: () => call<LenderRules[]>('/lenders'),
  createLender: (rules: LenderRulesInput, adminToken: string) =>
    call<LenderRules>('/lenders', { method: 'POST', body: rules, adminToken }),
  updateLender: (id: string, rules: LenderRulesInput, adminToken: string) =>
    call<LenderRules>(`/lenders/${id}`, { method: 'PUT', body: rules, adminToken }),
  deleteLender: (id: string, adminToken: string) =>
    call<void>(`/lenders/${id}`, { method: 'DELETE', adminToken }),
  listAiCalls: (adminToken: string) => call<AiCallSummary>('/assistant/calls', { adminToken }),
};
