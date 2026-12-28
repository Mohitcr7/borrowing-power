'use client';

import { useCallback, useEffect, useState } from 'react';
import type { LenderRules } from 'api/contracts';
import { AiCallTable } from '@/components/ai-call-table';
import { LenderForm } from '@/components/lender-form';
import { Loading, Notice } from '@/components/notice';
import { api, messageOf } from '@/lib/api';

export default function LendersPage() {
  const [lenders, setLenders] = useState<LenderRules[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const load = useCallback(
    () => api.listLenders().then(setLenders, (error) => setFailure(messageOf(error))),
    [],
  );
  useEffect(() => void load(), [load]);

  function reload() {
    setIsAdding(false);
    void load();
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Lender rules</h1>
          <p className="text-muted mt-1 text-sm">Changes apply to every calculation from the next one on.</p>
        </div>
        <label className="text-sm font-medium">
          Admin password
          <input
            type="password"
            autoComplete="off"
            value={adminToken}
            onChange={(event) => setAdminToken(event.target.value)}
            className="text-field mt-1"
          />
        </label>
      </div>
      {failure && <Notice tone="danger">{failure}</Notice>}
      {!lenders && !failure && <Loading>Loading lenders…</Loading>}
      <div className="space-y-4">
        {lenders?.map((lender) => (
          <LenderForm key={lender.id} lender={lender} adminToken={adminToken} onSaved={reload} />
        ))}
        {lenders &&
          (isAdding ? (
            <LenderForm adminToken={adminToken} onSaved={reload} />
          ) : (
            <button type="button" className="button-quiet" onClick={() => setIsAdding(true)}>
              Add a lender
            </button>
          ))}
      </div>
      <AiCallTable adminToken={adminToken} />
    </div>
  );
}
