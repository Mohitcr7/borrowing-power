'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { SavedScenario } from 'api/contracts';
import { Loading, Notice } from '@/components/notice';
import { api, messageOf } from '@/lib/api';
import { dateTime, dollars, joinNames } from '@/lib/format';

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<SavedScenario[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    api.listScenarios().then(setScenarios, (error) => setFailure(messageOf(error)));
  }, []);

  async function remove({ id, name }: SavedScenario) {
    if (!window.confirm(`Delete "${name}"? This can't be undone.`)) return;
    try {
      await api.deleteScenario(id);
      setScenarios((current) => current?.filter((scenario) => scenario.id !== id) ?? null);
    } catch (error) {
      setFailure(messageOf(error));
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-xl font-bold">Saved scenarios</h1>
      <p className="text-muted mt-1 mb-4 text-sm">
        This demo has no sign-in, so anyone with the link can see these. Don&apos;t save a real client&apos;s details.
      </p>
      {failure && <Notice tone="danger">{failure}</Notice>}
      {!scenarios && !failure && <Loading>Loading saved scenarios…</Loading>}
      {scenarios?.length === 0 && (
        <div className="panel px-4 py-10 text-center text-sm">
          <p>Nothing saved yet.</p>
          <Link href="/" className="button-primary mt-4">
            Open the calculator
          </Link>
        </div>
      )}
      <ul className="space-y-2">
        {scenarios?.map((scenario) => (
          <li key={scenario.id} className="panel flex items-center gap-3 p-4">
            <Link href={`/?scenario=${scenario.id}`} className="group min-w-0 flex-1">
              <span className="block truncate font-semibold group-hover:underline">{scenario.name}</span>
              <span className="amount text-muted block text-sm">{summarise(scenario)}</span>
              <span className="text-muted block text-xs">Saved {dateTime(scenario.updatedAt)}</span>
            </Link>
            <button
              type="button"
              onClick={() => remove(scenario)}
              aria-label={`Delete ${scenario.name}`}
              className="button-quiet"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function summarise({ comparison: { results, topLenderIds } }: SavedScenario): string {
  const top = results.filter((result) => topLenderIds.includes(result.lenderId));
  if (!top[0]) return 'No lender would lend';
  return `Up to ${dollars(top[0].maxBorrowing)} from ${joinNames(top.map((result) => result.lenderName))}`;
}
