import { useLayoutEffect, useState } from 'react';
import { find } from '../../lib/guide/targets';
import type { Step } from '../../lib/guide';

const LOOK_EVERY_MS = 100;
const SCROLL_FOR_MS = 3000;   // how long the page is still moved to what was found
const MARGIN = 70;            // px of the screen that the header and the tab bar may cover

const sameBox = (a: DOMRect | null, b: DOMRect | null) => a?.x === b?.x && a?.y === b?.y && a?.width === b?.width && a?.height === b?.height;

/** `window`: the window it is in, if it is in one. */
export interface Spot { box: DOMRect; window: DOMRect | null }

/**
 * Where on the screen a step's thing is, or null while it isn't there.
 * The page behind changes while the guide works on it, so its place is checked again and again.
 * What is further down the page is scrolled to, also when a photo above it loads and pushes it away.
 */
export function useSpot(step: Step): Spot | null {
  const [spot, setSpot] = useState<Spot | null>(null);
  useLayoutEffect(() => {
    let foundAt = 0;
    const look = () => {
      const el = find(step.at);
      if (!el) { setSpot(null); return; }
      let box = el.getBoundingClientRect();
      foundAt ||= Date.now();
      const isOutside = box.top < MARGIN || box.bottom > window.innerHeight - MARGIN;
      if (isOutside && !el.closest('.top') && Date.now() - foundAt < SCROLL_FOR_MS) {
        el.scrollIntoView({ block: box.height > window.innerHeight / 2 ? 'start' : 'center' });
        box = el.getBoundingClientRect();
      }
      // made here and not inside setSpot: React may run that again, and another object each time would never settle
      const now: Spot = { box, window: el.closest('.modal')?.getBoundingClientRect() ?? null };
      setSpot((was) => (was && sameBox(was.box, now.box) && sameBox(was.window, now.window) ? was : now));
    };
    look();
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    window.addEventListener('resize', look);
    return () => { window.clearInterval(timer); window.removeEventListener('resize', look); };
  }, [step]);
  return spot;
}
