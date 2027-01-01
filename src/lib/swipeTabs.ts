import { useEffect, useSyncExternalStore, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createSignal } from './signal';

const PHONE = '(max-width: 900px)';   // where the tabs are a bar at the bottom
const EDGE = 28;                      // from the very edge, a swipe is the phone's own "back"
const FAR = 70, FAST = 600;           // px, ms

// Each person turns it on or off for themselves; kept on the device, like the dark theme.
const OFF = 'teamlay-swipe-off';
const changed = createSignal();
export const useSwipeOn = () => useSyncExternalStore(changed.subscribe, () => localStorage.getItem(OFF) !== '1');
export function setSwipeOn(on: boolean) {
  if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1');
  changed.emit();
}

// Things that use a sideways drag themselves: windows, fields, a photo while
// areas are marked on it, and anything that scrolls sideways, like a wide table. Also the bars.
function takesSwipe(el: Element): boolean {
  if (el.closest('.top, .tour, .modal-bg, [role="dialog"], input, select, textarea, .locimg.picker, .shot')) return true;
  for (let x: Element | null = el; x && x !== document.body; x = x.parentElement) {
    if (x.scrollWidth > x.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return true;
  }
  return false;
}

// Pages inside a tab count as that tab (issue 106). Not the part's form: a swipe there would
// lose what was typed. Not scanning either, which is in no tab.
function tabOf(path: string): string {
  if (/^\/item\/\d+$/.test(path)) return '/';
  if (path.startsWith('/location/') || path === '/labels') return '/locations';
  if (path.startsWith('/packing/')) return '/packing';
  if (path.startsWith('/settings/')) return '/settings';
  return path;
}

/** On a phone, a sideways swipe moves to the tab beside the one that is open (issue 102). */
export function useSwipeTabs(page: RefObject<HTMLElement>, tabs: string[]) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const at = tabs.indexOf(tabOf(pathname));   // -1: a page that isn't in a tab
  const before = tabs[at - 1], after = at < 0 ? undefined : tabs[at + 1];
  useEffect(() => {
    if (at < 0) return;
    let from: { x: number; y: number; t: number } | null = null;
    const start = (e: TouchEvent) => {
      const p = e.touches[0];
      const ok = e.touches.length === 1 && window.matchMedia(PHONE).matches && (window.visualViewport?.scale ?? 1) < 1.05
        && p.clientX > EDGE && p.clientX < window.innerWidth - EDGE && !takesSwipe(e.target as Element);
      from = ok ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null;
    };
    const cancel = () => { from = null; };
    const end = (e: TouchEvent) => {
      const was = from, p = e.changedTouches[0];
      from = null;
      if (!was || e.timeStamp - was.t > FAST) return;
      const dx = p.clientX - was.x, dy = p.clientY - was.y;
      if (Math.abs(dx) < FAR || Math.abs(dx) < 2 * Math.abs(dy)) return;
      // the tabs run from right to left: pulling the page to the right brings the next one, from the left
      const to = dx > 0 ? after : before;
      if (to === undefined) return;
      nav(to);
      window.scrollTo(0, 0);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        page.current?.animate([{ transform: `translateX(${dx > 0 ? -40 : 40}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
    };
    // on the whole document: a short page ends before the bottom of the screen
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', cancel);
    };
  }, [page, nav, at, before, after]);
}
