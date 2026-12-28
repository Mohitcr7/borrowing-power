'use client';

import { type FormEvent, useState } from 'react';
import type { ClientInputs, Comparison, SavedScenario } from 'api/contracts';
import { api, type DraftInputs, messageOf } from '@/lib/api';
import {
  BLANK_FORM,
  EXAMPLE_CLIENT,
  FIELD_GROUPS,
  fieldLabel,
  fieldValue,
  sameInputs,
  toDraftInputs,
  toFormValues,
} from '@/lib/fields';
import { dollars, joinNames } from '@/lib/format';
import { useCalculation } from '@/lib/use-calculation';
import { ChatPanel } from './chat-panel';
import { ClientForm } from './client-form';
import { ComparisonHeadline, ComparisonTable } from './comparison-table';
import { Loading, Notice } from './notice';

interface Props {
  scenario?: SavedScenario;
  /** Called with the id after a save, so the page's address can point at it. */
  onSaved: (id: string) => void;
}

export function Calculator({ scenario, onSaved }: Props) {
  const [values, setValues] = useState(() => toFormValues(scenario?.inputs ?? EXAMPLE_CLIENT));
  const [saved, setSaved] = useState(scenario);
  const draft = toDraftInputs(values);
  const { latest, fieldErrors, failure, retry } = useCalculation(draft);

  const isValid = Object.keys(fieldErrors).length === 0;
  const isExample = !saved && sameInputs(EXAMPLE_CLIENT, draft);
  const ruleChanges = saved && latest ? findRuleChanges(saved, latest) : [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)_22rem] print:block">
      <div className="lg:row-span-2 xl:row-span-1 print:hidden">
        <div className="mb-3 flex min-h-10 items-center justify-between gap-2">
          <h1 className="text-lg font-bold">{isExample ? 'Example client' : 'Client details'}</h1>
          <button type="button" className="button-quiet" onClick={() => setValues(BLANK_FORM)}>
            Clear form
          </button>
        </div>
        <ClientForm
          values={values}
          fieldErrors={fieldErrors}
          warnings={isValid ? (latest?.calculation.warnings ?? []) : []}
          onChange={setValues}
        />
      </div>

      <div id="results" className="scroll-mt-4 space-y-4">
        <SaveBar
          saved={saved}
          draft={draft}
          canSave={isValid && !failure && latest !== null}
          onSaved={(next) => {
            setSaved(next);
            onSaved(next.id);
          }}
        />
        {failure && (
          <Notice tone="danger" onRetry={retry}>
            {failure}
          </Notice>
        )}
        {!isValid && latest && (
          <Notice tone="caution">Fill in the missing or marked details to update these results.</Notice>
        )}
        {ruleChanges.length > 0 && (
          <Notice tone="caution">
            Lender rules have changed since this was saved. It was {joinNames(ruleChanges)}. Save again to keep
            today&apos;s figures.
          </Notice>
        )}
        {latest ? (
          <div className={`space-y-4 transition-opacity ${isValid && !failure ? '' : 'opacity-50'}`}>
            <ComparisonHeadline comparison={latest.calculation} />
            <ComparisonTable inputs={latest.inputs} comparison={latest.calculation} />
            <PrintedInputs inputs={latest.inputs} />
          </div>
        ) : (
          !failure && <Loading>Working out what each lender would lend…</Loading>
        )}
        <p className="text-muted text-xs">
          Estimates from made-up lender rules. Not a loan offer, a credit decision or financial advice.
        </p>
      </div>

      <div className="lg:col-start-2 xl:sticky xl:top-4 xl:col-start-3 print:hidden">
        <ChatPanel inputs={latest?.inputs ?? null} />
      </div>

      {latest && <MobileSummary comparison={latest.calculation} />}
    </div>
  );
}

/** Lenders whose amount differs from the saved one, although the inputs are the same. */
function findRuleChanges(
  saved: SavedScenario,
  now: { inputs: ClientInputs; calculation: Comparison },
): string[] {
  if (!sameInputs(saved.inputs, now.inputs)) return [];
  return saved.comparison.results.flatMap(({ lenderId, lenderName, maxBorrowing }) => {
    const current = now.calculation.results.find((result) => result.lenderId === lenderId);
    return current?.maxBorrowing === maxBorrowing ? [] : [`${dollars(maxBorrowing)} from ${lenderName}`];
  });
}

function SaveBar({
  saved,
  draft,
  canSave,
  onSaved,
}: {
  saved: SavedScenario | undefined;
  draft: DraftInputs;
  canSave: boolean;
  onSaved: (scenario: SavedScenario) => void;
}) {
  const [name, setName] = useState(saved?.name ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUnchanged = saved && saved.name === name.trim() && sameInputs(saved.inputs, draft);
  const isDisabled = !canSave || isSaving;

  async function save(id?: string) {
    if (!name.trim()) return setError('Name this scenario first');
    setIsSaving(true);
    setError(null);
    try {
      onSaved(await (id ? api.updateScenario(id, name, draft) : api.createScenario(name, draft)));
    } catch (cause) {
      setError(messageOf(cause));
    }
    setIsSaving(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(saved?.id);
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2 print:hidden">
        <label htmlFor="scenario-name" className="sr-only">
          Scenario name
        </label>
        <input
          id="scenario-name"
          value={name}
          maxLength={80}
          autoComplete="off"
          placeholder="Name this scenario"
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby="save-status"
          className="text-field min-w-40 flex-1"
        />
        <button type="submit" disabled={isDisabled} className="button-primary">
          {saved ? 'Save changes' : 'Save'}
        </button>
        {saved && (
          <button type="button" disabled={isDisabled} onClick={() => save()} className="button-quiet">
            Save as new
          </button>
        )}
        <button type="button" disabled={!canSave} onClick={() => window.print()} className="button-quiet">
          Export PDF
        </button>
        <p
          id="save-status"
          role="status"
          className={`w-full text-xs empty:hidden ${error ? 'text-danger' : 'text-muted'}`}
        >
          {error ?? (saved ? (isUnchanged ? 'Saved' : 'Unsaved changes') : '')}
        </p>
      </form>
      <div className="hidden print:block">
        <h1 className="text-2xl font-bold">Borrowing power comparison</h1>
        <p className="text-muted text-sm">
          {name && `${name}, `}
          {new Date().toLocaleDateString('en-AU', { dateStyle: 'long' })}
        </p>
      </div>
    </>
  );
}

/** The client's details, on the PDF only. On screen the form shows them. */
const PrintedInputs = ({ inputs }: { inputs: ClientInputs }) => (
  <section className="hidden break-inside-avoid print:block">
    <h2 className="mb-2 text-sm font-bold">Client details used</h2>
    <dl className="amount grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
      {['applicantType', ...FIELD_GROUPS.flatMap(({ fields }) => fields.map(({ name }) => name))].map((name) => (
        <div key={name} className="flex justify-between">
          <dt className="text-muted">{fieldLabel(name)}</dt>
          <dd>{fieldValue(name, inputs[name as keyof ClientInputs])}</dd>
        </div>
      ))}
    </dl>
  </section>
);

/** On a phone the results are below the form, so the top line stays in view. */
function MobileSummary({ comparison }: { comparison: Comparison }) {
  const top = comparison.results.filter((result) => comparison.topLenderIds.includes(result.lenderId));
  return (
    <a
      href="#results"
      className="bg-ink fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 px-4 py-3 text-sm text-white lg:hidden print:hidden"
    >
      <span className="amount">
        <strong>{top[0] ? dollars(top[0].maxBorrowing) : 'Nothing to lend'}</strong>
        {top[0] && ` from ${joinNames(top.map((result) => result.lenderName))}`}
      </span>
      <span className="font-semibold underline">Results</span>
    </a>
  );
}
