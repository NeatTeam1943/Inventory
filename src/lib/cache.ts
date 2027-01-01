import { createSignal } from './signal';

// What pages already loaded, kept for this visit: going back to a page shows it
// at once while a fresh copy loads behind it. Any change saved to the database
// empties it (see api.ts), so nobody sees the value from before their own edit.
let store = new Map<string, unknown>();
let changes = 0;
const changed = createSignal();

export const cached = <T>(key: string | undefined) => (key ? (store.get(key) as T | undefined) : undefined);
export function clearCache() { store = new Map(); changes++; changed.emit(); }

/** Call before a request; the returned function keeps its answer, unless a change was saved meanwhile. */
export function keepFor(key: string | undefined): (data: unknown) => void {
  const started = store;
  return (data) => { if (key && started === store) store.set(key, data); };
}

/** How many changes were saved until now. What was asked for before the last one may be out of date. */
export const changeCount = () => changes;

// Something that was loaded, and stays on screen while a change is saved behind it: ticks of a
// checklist are saved one after the other, also when the person is already on another page.
const SETTLE_MS = 300;   // a page that made the change itself reloads by then
export function onOlderThanChange(loadedChange: () => number, refresh: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => { if (loadedChange() !== changes) refresh(); };
  const stop = changed.subscribe(() => { clearTimeout(timer); timer = setTimeout(check, SETTLE_MS); });
  return () => { stop(); clearTimeout(timer); };
}

// Coming back to the tab refreshes what is on screen quietly, at most this often.
const STALE_MS = 30_000;
export function onReturnToTab(loadedAt: () => number, refresh: () => void): () => void {
  const check = () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt() > STALE_MS) refresh(); };
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}
