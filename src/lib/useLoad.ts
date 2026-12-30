import { useEffect, useRef, useState } from 'react';
import { cached, keepFor, onReturnToTab } from './cache';

export interface Loaded<T> { data: T | undefined; error: string | null; reload: () => void }

// Load data with a reload function; errors are shown by the caller.
// With a cacheKey (unique per query), a page opened before shows its last data
// at once while it reloads. Don't use one where rows copy the data into inputs.
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], cacheKey?: string): Loaded<T> {
  const [data, setData] = useState<T | undefined>(() => cached<T>(cacheKey));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const loadedAt = useRef(0);
  const quiet = useRef(false);   // the next load is a background refresh: keep the page if it fails
  const reload = () => setTick((t) => t + 1);
  useEffect(() => {
    let alive = true;
    const hideError = quiet.current;
    quiet.current = false;
    const before = cached<T>(cacheKey);
    if (before !== undefined) setData(before);
    const keep = keepFor(cacheKey);
    loadedAt.current = Date.now();
    fn().then((d) => { keep(d); if (alive) { setData(d); setError(null); } })
      .catch((e: Error) => { if (alive && !hideError) setError(e.message); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  useEffect(() => onReturnToTab(() => loadedAt.current, () => { quiet.current = true; reload(); }), []);
  return { data, error, reload };
}
