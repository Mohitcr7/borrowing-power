import { useEffect, useState } from 'react';
import type { Calculation, ClientInputs } from 'api/contracts';
import { api, ApiError, type DraftInputs, messageOf } from './api';

const TYPING_PAUSE_MS = 250;

interface Problem {
  fieldErrors: Record<string, string>;
  failure: string | null;
}
const NO_PROBLEM: Problem = { fieldErrors: {}, failure: null };

/** Sends the inputs to the API shortly after they change, and keeps the last good result on screen. */
export function useCalculation(draft: DraftInputs) {
  const [latest, setLatest] = useState<{ inputs: ClientInputs; calculation: Calculation } | null>(null);
  const [problem, setProblem] = useState(NO_PROBLEM);
  const [attempt, setAttempt] = useState(0);

  // Compared as text, so "12800" becoming "12,800" in the box doesn't send another request.
  const body = JSON.stringify(draft);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const inputs = JSON.parse(body) as ClientInputs; // Only kept if the API accepts it.
      try {
        const calculation = await api.calculate(inputs, controller.signal);
        setLatest({ inputs, calculation });
        setProblem(NO_PROBLEM);
      } catch (error) {
        if (controller.signal.aborted) return;
        const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
        const failure = Object.keys(fieldErrors).length > 0 ? null : messageOf(error);
        setProblem({ fieldErrors, failure });
      }
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, attempt]);

  return { latest, ...problem, retry: () => setAttempt(attempt + 1) };
}
