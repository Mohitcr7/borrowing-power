import { type FormEvent, useRef, useState } from 'react';
import type { AssistantAnswer, ClientInputs, ToolCalculation } from 'api/contracts';
import { api, messageOf } from '@/lib/api';
import { fieldLabel, fieldValue, sameInputs } from '@/lib/fields';
import { change, dollars, limitName } from '@/lib/format';
import { Notice } from './notice';

const SUGGESTIONS = [
  'Why do the lenders offer different amounts?',
  'What if they paid off the car loan?',
  'How much would the limit change if the credit card limit dropped to $5,000?',
  'Which input is holding this client back the most?',
];

interface Turn extends AssistantAnswer {
  question: string;
  inputs: ClientInputs;
}

export function ChatPanel({ inputs }: { inputs: ClientInputs | null }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ question: string; message: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);

  const scrollToEnd = () => requestAnimationFrame(() => log.current?.scrollTo({ top: log.current.scrollHeight }));

  async function ask(question: string) {
    if (!inputs || asking) return;
    setAsking(question);
    setFailure(null);
    setDraft('');
    scrollToEnd();
    try {
      const history = turns.slice(-6).map(({ question, answer }) => ({ question, answer }));
      const response = await api.ask(inputs, question, history);
      setTurns([...turns, { question, inputs, ...response }]);
    } catch (error) {
      setFailure({ question, message: messageOf(error) });
    }
    setAsking(null);
    scrollToEnd();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) void ask(draft.trim());
  }

  return (
    <section aria-labelledby="chat-title" className="panel flex max-h-[44rem] flex-col xl:max-h-[calc(100dvh-2rem)] print:hidden">
      <div className="border-line border-b px-4 py-3">
        <h2 id="chat-title" className="text-sm font-bold">
          Ask about this scenario
        </h2>
        <p className="text-muted mt-0.5 text-xs">
          Every figure comes from the calculator. It explains results, and doesn&apos;t give financial advice.
        </p>
      </div>

      <div ref={log} className="flex-1 space-y-5 overflow-y-auto px-4 py-4" aria-live="polite">
        {turns.map((turn, index) => (
          <article key={index} className="space-y-2">
            <Question>{turn.question}</Question>
            <p className="text-sm leading-relaxed whitespace-pre-line">{turn.answer}</p>
            {turn.calculations.length > 0 && <Figures calculations={turn.calculations} />}
            {inputs && !sameInputs(turn.inputs, inputs) && (
              <p className="text-caution text-xs">The inputs have changed since this answer.</p>
            )}
          </article>
        ))}
        {asking && (
          <div className="space-y-2">
            <Question>{asking}</Question>
            <p className="text-muted animate-pulse text-sm">Checking with the calculator…</p>
            <p className="text-muted animate-appear text-xs">
              This runs on a free AI model, so an answer can take 20 seconds or more.
            </p>
          </div>
        )}
        {failure && (
          <Notice tone="danger" onRetry={() => ask(failure.question)}>
            {failure.message}
          </Notice>
        )}
        {turns.length === 0 && !asking && !failure && (
          <ul className="space-y-2">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  disabled={!inputs}
                  onClick={() => ask(suggestion)}
                  className="border-line hover:border-brand hover:bg-brand-tint w-full cursor-pointer rounded-lg border px-3 py-2.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={submit} className="border-line flex gap-2 border-t p-3">
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <input
          id="question"
          value={draft}
          maxLength={500}
          autoComplete="off"
          placeholder="Ask a question"
          onChange={(event) => setDraft(event.target.value)}
          className="text-field"
        />
        <button type="submit" disabled={!inputs || Boolean(asking) || !draft.trim()} className="button-primary">
          Ask
        </button>
      </form>
    </section>
  );
}

const Question = ({ children }: { children: string }) => (
  <p className="bg-brand-tint ml-8 w-fit justify-self-end rounded-lg px-3 py-2 text-sm font-medium">{children}</p>
);

/** The tool results themselves, not the model's words, so a broker can check the answer. */
function Figures({ calculations }: { calculations: ToolCalculation[] }) {
  return (
    <details open={calculations.length === 1} className="border-line rounded-lg border text-xs">
      <summary className="text-muted cursor-pointer px-3 py-2 font-medium">
        Calculator figures{calculations.length > 1 && ` (${calculations.length} tests)`}
      </summary>
      {calculations.map((calculation, index) => (
        <div key={index} className="border-line border-t px-3 py-2">
          <p className="font-semibold">{calculation.title}</p>
          {calculation.changedInputs.map(({ input, from, to }) => (
            <p key={input} className="amount text-muted">
              {fieldLabel(input)}: {fieldValue(input, from)} to {fieldValue(input, to)}
            </p>
          ))}
          <table className="mt-1.5 w-full [&_td]:whitespace-nowrap">
            <tbody>
              {calculation.lenders.map((lender) => (
                <tr key={lender.lender}>
                  <th scope="row" className="min-w-14 py-0.5 pr-1 text-left font-normal">
                    {lender.lender}
                  </th>
                  <td className="py-0.5 text-right font-semibold">{dollars(lender.maxBorrowing)}</td>
                  <td className="text-muted py-0.5 pl-2">({limitName(lender.limitApplied)} limit)</td>
                  {calculation.changedInputs.length > 0 && (
                    <td className="py-0.5 pl-2 text-right">{change(lender.changeInMaxBorrowing)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
