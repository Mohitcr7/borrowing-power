import { useState } from 'react';
import type { AiCallSummary } from 'api/contracts';
import { api, messageOf } from '@/lib/api';
import { dateTime, number } from '@/lib/format';

export function AiCallTable({ adminToken }: { adminToken: string }) {
  const [summary, setSummary] = useState<AiCallSummary | null>(null);
  const [failure, setFailure] = useState('');

  const load = () =>
    api.listAiCalls(adminToken).then(
      (next) => {
        setSummary(next);
        setFailure('');
      },
      (error) => setFailure(messageOf(error)),
    );

  return (
    <section aria-labelledby="ai-calls" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ai-calls" className="text-lg font-bold">
            Assistant calls
          </h2>
          <p className="text-muted text-sm">
            {summary
              ? `US$${summary.spentTodayUsd.toFixed(3)} spent today. The latest 50 calls are below.`
              : 'What each question cost and how it went. Questions are not stored.'}
          </p>
        </div>
        <button type="button" disabled={!adminToken} onClick={load} className="button-quiet">
          {summary ? 'Refresh' : 'Show calls'}
        </button>
      </div>
      {failure && <p className="text-danger mt-2 text-sm">{failure}</p>}
      {summary && summary.calls.length > 0 && (
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="text-muted">
              <tr>
                {['When', 'Outcome', 'Tools called', 'Time', 'Tokens in / out', 'Cost', 'Model', 'Prompt'].map(
                  (heading) => (
                    <th key={heading} scope="col" className="px-3 py-2 font-medium">
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {summary.calls.map((call) => (
                <tr key={call.id} className="border-line border-t">
                  <td className="px-3 py-2">{dateTime(call.createdAt)}</td>
                  <td className="px-3 py-2">{call.outcome}</td>
                  <td className="px-3 py-2">{call.toolsCalled.join(', ') || 'none'}</td>
                  <td className="px-3 py-2">{(call.durationMs / 1000).toFixed(1)} s</td>
                  <td className="px-3 py-2">
                    {number(call.inputTokens + call.cacheReadTokens + call.cacheWriteTokens)} /{' '}
                    {number(call.outputTokens)}
                  </td>
                  <td className="px-3 py-2">US${call.costUsd.toFixed(4)}</td>
                  <td className="px-3 py-2">{call.model}</td>
                  <td className="px-3 py-2">{call.promptVersion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
