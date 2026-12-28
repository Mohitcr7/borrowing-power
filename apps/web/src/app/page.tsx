'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { SavedScenario } from 'api/contracts';
import { Calculator } from '@/components/calculator';
import { Loading, Notice } from '@/components/notice';
import { api, messageOf } from '@/lib/api';

export default function CalculatorPage() {
  return (
    <Suspense>
      <CalculatorForAddress />
    </Suspense>
  );
}

/** Opens the scenario in the address (`/?scenario=…`), or the example client. */
function CalculatorForAddress() {
  const id = useSearchParams().get('scenario');
  // The first save changes the address. The page keeps its old key, so the chat isn't lost.
  const [keyAfterSave, setKeyAfterSave] = useState<{ id: string; key: string } | null>(null);
  const key = id && id === keyAfterSave?.id ? keyAfterSave.key : (id ?? 'new');

  function onSaved(savedId: string) {
    if (savedId === id) return;
    setKeyAfterSave({ id: savedId, key });
    window.history.replaceState(null, '', `/?scenario=${savedId}`);
  }

  return key === 'new' ? (
    <Calculator key={key} onSaved={onSaved} />
  ) : (
    <SavedCalculator key={key} id={key} onSaved={onSaved} />
  );
}

function SavedCalculator({ id, onSaved }: { id: string; onSaved: (id: string) => void }) {
  const [scenario, setScenario] = useState<SavedScenario | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    api.getScenario(id).then(setScenario, (error) => setFailure(messageOf(error)));
  }, [id]);

  if (failure) return <Notice tone="danger">{failure}</Notice>;
  if (!scenario) return <Loading>Opening the scenario…</Loading>;
  return <Calculator scenario={scenario} onSaved={onSaved} />;
}
