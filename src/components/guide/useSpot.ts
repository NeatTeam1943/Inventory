import { useLayoutEffect, useState } from 'react';
import type { Step } from '../../lib/guide';

const LOOK_EVERY_MS = 200;
const SCROLL_FOR_MS = 3000;   // how long the page is still moved to what was found
const MARGIN = 70;            // px of the screen that the header and the tab bar may cover

const sameBox = (a: DOMRect, b: DOMRect) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

function findShown(at: Step['at']): Element | undefined {
  return [at].flat().flatMap((s) => [...document.querySelectorAll(s)]).find((x) => x.getBoundingClientRect().width > 0);
}

/**
 * Where on the screen a step's thing is, or null while it isn't there.
 * The page behind may still be loading, so its place is checked again and again. What is
 * further down the page is scrolled to, also when a photo above it loads and pushes it away.
 */
export function useSpot(step: Step, onPage: boolean): DOMRect | null {
  const [spot, setSpot] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    let foundAt = 0;
    const look = () => {
      const el = onPage ? findShown(step.at) : undefined;
      if (!el) { setSpot(null); return; }
      let box = el.getBoundingClientRect();
      foundAt ||= Date.now();
      const isOutside = box.top < MARGIN || box.bottom > window.innerHeight - MARGIN;
      if (isOutside && !el.closest('.top') && Date.now() - foundAt < SCROLL_FOR_MS) {
        el.scrollIntoView({ block: box.height > window.innerHeight / 2 ? 'start' : 'center' });
        box = el.getBoundingClientRect();
      }
      setSpot((was) => (was && sameBox(was, box) ? was : box));
    };
    look();
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    window.addEventListener('resize', look);
    return () => { window.clearInterval(timer); window.removeEventListener('resize', look); };
  }, [step, onPage]);
  return spot;
}
