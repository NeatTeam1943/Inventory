import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Chapter } from '../../lib/guide';
import { useKeys } from '../../lib/useKeys';
import { useSpot } from './useSpot';

const GAP = 16;    // px between the card and what is lit up
const EDGE = 12;   // px between the card and the side of the screen
const CARD_WIDTH = 340;

/** One chapter: a card that goes over the real pages and lights up what it talks about. */
export function Tour({ chapter, onMenu, onFinish, onClose }: { chapter: Chapter; onMenu: () => void; onFinish: () => void; onClose: () => void }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [i, setI] = useState(0);
  const [cardHeight, setCardHeight] = useState(200);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const shownPage = useRef('');
  const step = chapter.steps[i];
  const isLast = i === chapter.steps.length - 1;
  const forward = useCallback(() => (isLast ? onFinish() : setI((n) => n + 1)), [isLast, onFinish]);

  useEffect(() => {
    if (shownPage.current !== step.page) { nav(step.page, { replace: true }); window.scrollTo(0, 0); }
    shownPage.current = step.page;
    next.current?.focus({ preventScroll: true });
  }, [step, nav]);

  usePageOutOfReach();
  const spot = useSpot(step, pathname === step.page);
  useLayoutEffect(() => { if (card.current) setCardHeight(card.current.offsetHeight); }, [step, spot]);

  useKeys(useCallback((key: string) => {
    if (key === 'Escape') onClose();
    else if (key === 'ArrowLeft') forward();   // the site runs from right to left
    else if (key === 'ArrowRight') setI((n) => Math.max(0, n - 1));
  }, [onClose, forward]));

  return (
    <div className={'tour' + (spot ? '' : ' plain')}>
      {spot && <div className="tour-spot" style={{ left: spot.x - 5, top: spot.y - 5, width: spot.width + 10, height: spot.height + 10 }} />}
      <div ref={card} className="tour-card" role="dialog" aria-modal="true" aria-label={`${chapter.name}: ${step.title}`} style={cardPlace(spot, cardHeight)}>
        <div className="tour-head">
          <button className="link" onClick={onMenu}>לכל השלבים</button>
          <span className="muted">{chapter.name}</span>
          <button className="icon" onClick={onClose} aria-label="סגירת ההדרכה">✕</button>
        </div>
        <div className="tour-bar" role="img" aria-label={`${i + 1} מתוך ${chapter.steps.length}`}>
          {chapter.steps.map((s, n) => <i key={s.title} className={n <= i ? 'on' : ''} />)}
        </div>
        <div aria-live="polite">
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </div>
        <div className="actions">
          <button ref={next} className="primary" onClick={forward}>{isLast ? 'סיום השלב' : 'הבא'}</button>
          {i > 0 && <button onClick={() => setI(i - 1)}>הקודם</button>}
        </div>
      </div>
    </div>
  );
}

// the page behind can't be reached with the keyboard either
function usePageOutOfReach() {
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    root.inert = true;
    return () => { root.inert = false; };
  }, []);
}

/** The card is under what is lit up, or above it, or over the end of something as tall as the screen. With nothing lit up it is in the middle. */
function cardPlace(spot: DOMRect | null, cardHeight: number): CSSProperties {
  const screenWidth = window.innerWidth, screenHeight = window.innerHeight;
  const width = Math.min(CARD_WIDTH, screenWidth - 2 * EDGE);
  if (!spot) return { width, top: '50%', left: (screenWidth - width) / 2, translate: '0 -50%' };
  const left = Math.min(Math.max(spot.x + spot.width / 2 - width / 2, EDGE), screenWidth - width - EDGE);
  const room = cardHeight + GAP + EDGE;
  if (screenHeight - spot.bottom >= room) return { width, left, top: spot.bottom + GAP };
  if (spot.top >= room) return { width, left, bottom: screenHeight - spot.top + GAP };
  return { width, left, bottom: EDGE };
}
