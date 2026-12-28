import type { ReactNode } from 'react';

const TONES = {
  danger: 'bg-danger-tint text-danger',
  caution: 'bg-caution-tint text-caution',
};

export function Notice({
  tone,
  children,
  onRetry,
}: {
  tone: keyof typeof TONES;
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-lg px-4 py-3 text-sm ${TONES[tone]}`}>
      {children}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-2 cursor-pointer font-semibold underline">
          Retry
        </button>
      )}
    </div>
  );
}

/** The second line appears by itself after four seconds, when the server is probably waking up. */
export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="text-muted px-4 py-10 text-center text-sm">
      <p>{children}</p>
      <p className="animate-appear mt-1">
        The server sleeps when nobody is using it. Waking it can take up to a minute.
      </p>
    </div>
  );
}
