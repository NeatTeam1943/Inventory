import { useEffect, useRef, useState } from 'react';

/** A tick shows at once and is saved behind it, one after the other, so ticking a whole box
 *  doesn't wait for the server between lines (issue 119). The page reloads after the last one.
 *  `saved` is what the server answered: once it is fresh, it is shown instead of the ticks. */
export function useTicks({ saved, onError, reload }: { saved: unknown[]; onError: (message: string | null) => void; reload: () => void }) {
  const [ticks, setTicks] = useState<Map<string, boolean>>(new Map());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef(0);

  const forget = (key: string) => setTicks((t) => { const left = new Map(t); left.delete(key); return left; });
  const tick = (key: string, on: boolean, save: () => Promise<unknown>) => {
    onError(null);
    setTicks((t) => new Map(t).set(key, on));
    waiting.current++;
    queue.current = queue.current.then(async () => {
      try { await save(); }
      catch (e) { forget(key); onError((e as Error).message); }
      finally { if (--waiting.current === 0) reload(); }
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (waiting.current === 0) setTicks((t) => (t.size ? new Map() : t)); }, saved);

  /** Runs a change only after every tick before it was saved. */
  const afterTicks = async (change: () => Promise<unknown>) => { await queue.current; return change(); };
  return { ticks, tick, forget, afterTicks };
}
