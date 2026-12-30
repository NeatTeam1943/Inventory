import { useEffect, useState } from 'react';
import { CHECK_EVENT, newerVersion, openVersion } from '../lib/version';

const EVERY_MS = 5 * 60_000;
const AT_MOST_MS = 30_000;

/** Offers a reload when a newer version is live. Never reloads by itself: that would lose what is being typed. */
export function UpdateBar() {
  const [latest, setLatest] = useState<string | null>(null);
  const [later, setLater] = useState<string | null>(null);   // closed for this version, until the site is opened again
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let alive = true;
    let last = 0;
    const check = async () => {
      last = Date.now();
      const v = await newerVersion();
      if (v && alive) setLatest(v);
    };
    const onVisible = () => { if (document.visibilityState === 'visible' && Date.now() - last > AT_MOST_MS) check(); };
    check();
    const timer = setInterval(onVisible, EVERY_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(CHECK_EVENT, check);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(CHECK_EVENT, check);
    };
  }, []);
  if (!latest || latest === later) return null;
  return (
    <div className="update-bar" role="status">
      <span>יש גרסה חדשה של האתר</span>
      <button className="primary" disabled={opening} onClick={() => { setOpening(true); void openVersion(latest); }}>רענון</button>
      <button className="icon" onClick={() => setLater(latest)} title="אחר כך" aria-label="אחר כך">✕</button>
    </div>
  );
}
