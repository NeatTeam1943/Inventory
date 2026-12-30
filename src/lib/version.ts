export const CHECK_EVENT = 'teamlay-check-version';

/** Ask for a check now, e.g. after an error that an outdated copy of the site can cause. */
export const checkVersion = () => window.dispatchEvent(new Event(CHECK_EVENT));

// Every build gives the main script a new name, so a different name in the
// index.html on the server means this tab runs an old version. Only the site's own
// script counts: a browser extension can add one of its own to the page (issue 118).
const BASE = import.meta.env.BASE_URL;
const scriptOf = (d: Document) => Array.from(d.querySelectorAll('script[type=module][src]'))
  .map((s) => s.getAttribute('src')!).find((src) => src.startsWith(`${BASE}assets/`)) ?? null;
const running = scriptOf(document);

/** The newer version that is live, or null when this is the newest one (or we can't tell). */
export async function newerVersion(): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}index.html?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const latest = scriptOf(new DOMParser().parseFromString(await res.text(), 'text/html'));
    return running && latest && latest !== running ? latest : null;
  } catch { return null; }   // offline: ask again next time
}

const TRIED = 'teamlay-update-tried';

/** Opens the new version. A plain reload can bring the old page back from a copy kept on the way
    (issue 118), so the page is asked for under an address that nobody has a copy of. */
export async function openVersion(latest: string) {
  try {
    if (sessionStorage.getItem(TRIED) === latest && 'serviceWorker' in navigator) {
      // tried before and the old one came back: drop the copy saved on this device as well
      for (const k of await caches.keys()) if (k.startsWith('teamlay-app-')) await caches.delete(k);
      await (await navigator.serviceWorker.getRegistration(BASE))?.unregister();
    }
    sessionStorage.setItem(TRIED, latest);
  } catch { /* storage is blocked: the new address alone is usually enough */ }
  window.location.replace(`${BASE}?v=${Date.now()}${window.location.hash}`);
}

/** Once the page is open, its address goes back to the usual one. */
export function tidyAddress() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('v')) return;
  url.searchParams.delete('v');
  window.history.replaceState(window.history.state, '', url);
}
