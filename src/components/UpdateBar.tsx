import { useEffect, useState } from 'react';
import { CHECK_EVENT, isOutdated } from '../lib/version';

const EVERY_MS = 5 * 60_000;
const AT_MOST_MS = 30_000;

/** Offers a reload when a newer version is live. Never reloads by itself: that would lose what is being typed. */
export function UpdateBar() {
  const [outdated, setOutdated] = useState(false);
  useEffect(() => {
    if (outdated) return;
    let alive = true;
    let last = 0;
    const check = async () => {
      last = Date.now();
      if (await isOutdated() && alive) setOutdated(true);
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
  }, [outdated]);
  if (!outdated) return null;
  return (
    <div className="update-bar" role="status">
      <span>יש גרסה חדשה של האתר</span>
      <button className="primary" onClick={() => window.location.reload()}>רענון</button>
    </div>
  );
}
