import { useState } from 'react';

/** Runs an async action, keeps its error to show, and tells when it is running. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); after?.(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return { busy, error, run, setError };
}

export type Action = ReturnType<typeof useAction>;
