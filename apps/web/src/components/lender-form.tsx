import { type FormEvent, useState } from 'react';
import type { LenderRules, LenderRulesInput } from 'api/contracts';
import { api, ApiError, messageOf } from '@/lib/api';
import { number, parseTyped } from '@/lib/format';

const RULES: { name: Exclude<keyof LenderRulesInput, 'name'>; label: string; unit: string }[] = [
  { name: 'interestRatePct', label: 'Interest rate', unit: '%' },
  { name: 'bufferPct', label: 'Assessment buffer', unit: '%' },
  { name: 'rentalSharePct', label: 'Rent counted', unit: '%' },
  { name: 'cardCommitmentPct', label: 'Card limits counted each month', unit: '%' },
  { name: 'minExpensesSingle', label: 'Minimum expenses, single', unit: '$ a month' },
  { name: 'minExpensesCouple', label: 'Minimum expenses, couple', unit: '$ a month' },
  { name: 'minExpensesPerDependant', label: 'Extra for each dependant', unit: '$ a month' },
  { name: 'maxDti', label: 'Maximum debt-to-income', unit: '× income' },
];

interface Props {
  /** Left out for a new lender. */
  lender?: LenderRules;
  adminToken: string;
  onSaved: () => void;
}

export function LenderForm({ lender, adminToken, onSaved }: Props) {
  const [name, setName] = useState(lender?.name ?? '');
  const [rules, setRules] = useState<Record<string, string>>(() =>
    Object.fromEntries(RULES.map((rule) => [rule.name, lender ? number(lender[rule.name]) : ''])),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const idPrefix = lender?.id ?? 'new';

  async function run(action: () => Promise<unknown>, done: string) {
    setFieldErrors({});
    setStatus('Saving…');
    try {
      await action();
      setStatus(done);
      onSaved();
    } catch (error) {
      setFieldErrors(error instanceof ApiError ? error.fieldErrors : {});
      setStatus(messageOf(error));
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Sent as typed. The API checks every rule and names the ones to fix.
    const typed = Object.fromEntries(RULES.map((rule) => [rule.name, parseTyped(rules[rule.name] ?? '')]));
    const body = { name, ...typed } as unknown as LenderRulesInput;
    void run(
      () => (lender ? api.updateLender(lender.id, body, adminToken) : api.createLender(body, adminToken)),
      'Saved',
    );
  }

  function remove() {
    if (!lender || !window.confirm(`Delete ${lender.name}? Saved scenarios keep its old figures.`)) return;
    void run(() => api.deleteLender(lender.id, adminToken), 'Deleted');
  }

  const field = (key: string, label: string, unit: string, value: string, onChange: (value: string) => void) => (
    <div key={key}>
      <label htmlFor={`${idPrefix}-${key}`} className="flex justify-between gap-2 text-xs font-medium">
        {label} <span className="text-muted font-normal">{unit}</span>
      </label>
      <input
        id={`${idPrefix}-${key}`}
        value={value}
        autoComplete="off"
        inputMode={key === 'name' ? 'text' : 'decimal'}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(fieldErrors[key])}
        aria-describedby={fieldErrors[key] ? `${idPrefix}-${key}-error` : undefined}
        className="text-field mt-1"
      />
      {fieldErrors[key] && (
        <p id={`${idPrefix}-${key}-error`} className="text-danger mt-1 text-xs font-medium">
          {fieldErrors[key]}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} aria-label={lender?.name ?? 'New lender'} className="panel p-4">
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {field('name', 'Lender name', '', name, setName)}
        {RULES.map((rule) =>
          field(rule.name, rule.label, rule.unit, rules[rule.name] ?? '', (value) =>
            setRules({ ...rules, [rule.name]: value }),
          ),
        )}
      </div>
      <div className="mt-4 flex items-center gap-2">
        <button type="submit" disabled={!adminToken} className="button-primary">
          {lender ? 'Save' : 'Add lender'}
        </button>
        {lender && (
          <button type="button" disabled={!adminToken} onClick={remove} className="button-quiet">
            Delete
          </button>
        )}
        <p role="status" className="text-muted text-sm">
          {status || (!adminToken && 'Enter the admin password to make changes.')}
        </p>
      </div>
    </form>
  );
}
