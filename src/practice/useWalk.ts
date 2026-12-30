import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Chapter } from '../lib/guide';
import { appear, missing, press } from '../lib/guide/targets';
import type { PracticeData } from '../lib/practice/client';
import { applyTheme, initialTheme } from '../lib/theme';

const REPLAY_MS = 1500;   // how long to wait for each thing when going back

/** Walks through the steps of a chapter on the practice pages. A step that names a page starts
 *  the site anew on it. Going back can't undo a press, so it starts from the last page that was
 *  opened, with the data as it was there, and does the steps from there again. */
export function useWalk({ steps }: Chapter, data: PracticeData) {
  const [scene, setScene] = useState<{ key: number; page: string } | null>(null);
  const [at, setAt] = useState(-1);
  const [isRewinding, setRewinding] = useState(false);
  const saved = useRef(new Map<number, string>());   // by step that opens a page: the data then
  const acting = useRef<Promise<void>>(Promise.resolve());
  const isMoving = useRef(false), hurry = useRef(false);

  const openPage = useCallback((n: number) => {
    applyTheme(initialTheme());
    window.scrollTo(0, 0);
    // at once: the old page must be gone before anything is looked for
    flushSync(() => setScene((was) => ({ key: (was?.key ?? 0) + 1, page: steps[n].page! })));
  }, [steps]);

  const act = useCallback((n: number, isFast: () => boolean) =>
    (steps[n].acts ?? []).reduce((before, a) => before.then(() => a(isFast)), Promise.resolve()), [steps]);

  const enter = useCallback(async (n: number) => {
    if (steps[n].page) { saved.current.set(n, data.save()); openPage(n); }
    if (steps[n].at && !await appear(steps[n].at)) missing(`step "${steps[n].title}"`, steps[n].at);
    setAt(n);
    acting.current = act(n, () => hurry.current);
  }, [steps, data, openPage, act]);

  const finishStep = useCallback(async (n: number) => {
    const { press: what, at: lit } = steps[n];
    const target = what === true ? lit : what;
    if (target !== undefined) await press(target);
  }, [steps]);

  /** One move at a time. What the guide is still typing is finished first, at once. */
  const move = useCallback(async (go: () => Promise<void>) => {
    if (isMoving.current) return;
    isMoving.current = true;
    hurry.current = true;
    try { await acting.current; hurry.current = false; await go(); }
    finally { hurry.current = false; isMoving.current = false; }
  }, []);

  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    void move(() => enter(0));
  }, [move, enter]);

  const next = useCallback(() => move(async () => { await finishStep(at); await enter(at + 1); }), [move, finishStep, enter, at]);
  const back = useCallback(() => {
    if (at < 1) return;
    void move(async () => {
      const to = at - 1;
      let from = to;
      while (!steps[from].page) from--;
      setRewinding(true);
      data.restore(saved.current.get(from)!);
      openPage(from);
      for (let n = from; n < to; n++) {
        await appear(steps[n].at, REPLAY_MS);
        await act(n, () => true);
        await finishStep(n);
      }
      await appear(steps[to].at, REPLAY_MS);
      setAt(to);
      setRewinding(false);
      acting.current = act(to, () => hurry.current);
    });
  }, [move, steps, data, openPage, act, finishStep, at]);

  return { scene, at, isRewinding, next, back };
}
