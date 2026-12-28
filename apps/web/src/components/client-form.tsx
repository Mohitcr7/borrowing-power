import { useState } from 'react';
import type { InputWarning } from 'api/contracts';
import { FIELD_GROUPS, type FormValues } from '@/lib/fields';
import { tidyTyped } from '@/lib/format';

interface Props {
  values: FormValues;
  fieldErrors: Record<string, string>;
  warnings: InputWarning[];
  onChange: (values: FormValues) => void;
}

export function ClientForm({ values, fieldErrors, warnings, onChange }: Props) {
  // An empty box is only an error once someone has been in it.
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());

  return (
    <form className="panel divide-line divide-y print:hidden" onSubmit={(event) => event.preventDefault()}>
      {FIELD_GROUPS.map((group) => (
        <fieldset key={group.title} className="p-4">
          <legend className="float-left mb-3 w-full text-sm font-bold">{group.title}</legend>
          <div className="clear-both space-y-3">
            {group.title === 'Household' && (
              <ApplicantType
                value={values.applicantType}
                onChange={(applicantType) => onChange({ ...values, applicantType })}
              />
            )}
            {group.fields.map(({ name, label, hint, isMoney, unit }) => {
              const error = visited.has(name) || values[name] !== '' ? fieldErrors[name] : undefined;
              const warning = error ? undefined : warnings.find((item) => item.field === name)?.message;
              const notes = [hint && `${name}-hint`, (error || warning) && `${name}-message`];
              return (
                <div key={name}>
                  <label htmlFor={name} className="flex flex-wrap justify-between gap-x-2 text-sm font-medium">
                    {label}
                    {hint && (
                      <span id={`${name}-hint`} className="text-muted text-xs leading-5 font-normal">
                        {hint}
                      </span>
                    )}
                  </label>
                  <div className="relative mt-1">
                    {isMoney && (
                      <span aria-hidden className="text-muted absolute inset-y-0 left-3 flex items-center text-sm">
                        $
                      </span>
                    )}
                    <input
                      id={name}
                      type="text"
                      inputMode={isMoney ? 'decimal' : 'numeric'}
                      autoComplete="off"
                      value={values[name]}
                      onChange={(event) => onChange({ ...values, [name]: event.target.value })}
                      onBlur={(event) => {
                        setVisited(new Set(visited).add(name));
                        const tidied = tidyTyped(event.target.value);
                        if (tidied !== values[name]) onChange({ ...values, [name]: tidied });
                      }}
                      aria-invalid={Boolean(error)}
                      aria-describedby={notes.filter(Boolean).join(' ') || undefined}
                      className={`text-field pr-20 ${isMoney ? 'pl-6.5' : ''}`}
                    />
                    <span
                      aria-hidden
                      className="text-muted pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs"
                    >
                      {unit}
                    </span>
                  </div>
                  {(error || warning) && (
                    <p
                      id={`${name}-message`}
                      className={`mt-1 text-xs ${error ? 'text-danger font-medium' : 'text-caution'}`}
                    >
                      {error ?? warning}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
    </form>
  );
}

function ApplicantType({
  value,
  onChange,
}: {
  value: FormValues['applicantType'];
  onChange: (value: FormValues['applicantType']) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Applicants" className="border-line bg-page grid grid-cols-2 rounded-md border p-0.5">
      {(['single', 'couple'] as const).map((type) => (
        <label
          key={type}
          className="has-checked:bg-surface has-focus-visible:outline-brand text-muted has-checked:text-ink flex min-h-9 cursor-pointer items-center justify-center rounded text-sm font-medium has-checked:font-semibold has-checked:shadow-sm has-focus-visible:outline-2"
        >
          <input
            type="radio"
            name="applicantType"
            value={type}
            checked={value === type}
            onChange={() => onChange(type)}
            className="sr-only"
          />
          {type === 'single' ? 'Single' : 'Couple'}
        </label>
      ))}
    </div>
  );
}
