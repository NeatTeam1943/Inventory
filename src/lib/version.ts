export const CHECK_EVENT = 'teamlay-check-version';

/** Ask for a check now, e.g. after an error that an outdated copy of the site can cause. */
export const checkVersion = () => window.dispatchEvent(new Event(CHECK_EVENT));

// Every build gives the main script a new name, so a different name in the
// index.html on the server means this tab runs an old version.
const scriptOf = (d: Document) => d.querySelector('script[type=module][src]')?.getAttribute('src') ?? null;
const running = scriptOf(document);

export async function isOutdated(): Promise<boolean> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}index.html?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const latest = scriptOf(new DOMParser().parseFromString(await res.text(), 'text/html'));
    return Boolean(running && latest && latest !== running);
  } catch { return false; }   // offline: ask again next time
}
