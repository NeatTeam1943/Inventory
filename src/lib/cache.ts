// What pages already loaded, kept for this visit: going back to a page shows it
// at once while a fresh copy loads behind it. Any change saved to the database
// empties it (see api.ts), so nobody sees the value from before their own edit.
let store = new Map<string, unknown>();

export const cached = <T>(key: string | undefined) => (key ? (store.get(key) as T | undefined) : undefined);
export function clearCache() { store = new Map(); }

/** Call before a request; the returned function keeps its answer, unless a change was saved meanwhile. */
export function keepFor(key: string | undefined): (data: unknown) => void {
  const started = store;
  return (data) => { if (key && started === store) store.set(key, data); };
}

// Coming back to the tab refreshes what is on screen quietly, at most this often.
const STALE_MS = 30_000;
export function onReturnToTab(loadedAt: () => number, refresh: () => void): () => void {
  const check = () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt() > STALE_MS) refresh(); };
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}
