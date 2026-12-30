import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Chapter } from '../../lib/guide';
import { useKeys } from '../../lib/useKeys';
import { usePageOutOfReach } from './usePageOutOfReach';
import { useSpot, type Spot } from './useSpot';

const GAP = 16;    // px between the card and what is lit up
const EDGE = 12;   // px between the card and the side of the screen
const CARD_WIDTH = 340;

/** The card of one step, over the practice pages, with a light on what it talks about. */
export function Tour({ chapter, at, isHidden, can, onNext, onBack, onMenu, onFinish, onClose }: {
  chapter: Chapter; at: number;
  isHidden: boolean;   // while the pages go back to an earlier step
  can: (perm: string) => boolean;
  onNext: () => void; onBack: () => void; onMenu: () => void; onFinish: () => void; onClose: () => void;
}) {
  const [cardHeight, setCardHeight] = useState(200);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = chapter.steps[at];
  const isLast = at === chapter.steps.length - 1;
  const forward = isLast ? onFinish : onNext;

  usePageOutOfReach('.tour');
  useEffect(() => { next.current?.focus({ preventScroll: true }); }, [step]);
  const found = useSpot(step);
  const spot = isHidden ? null : found;
  useLayoutEffect(() => { if (card.current) setCardHeight(card.current.offsetHeight); }, [step, spot]);

  useKeys(useCallback((key: string) => {
    if (key === 'Escape') onClose();
    else if (key === 'ArrowLeft') forward();   // the site runs from right to left
    else if (key === 'ArrowRight') onBack();
  }, [onClose, forward, onBack]));

  const around = spot && { left: spot.box.x - 5, top: spot.box.y - 5, width: spot.box.width + 10, height: spot.box.height + 10 };
  const isForOthers = step.by !== undefined && !can(step.by);
  return (
    // data-no-shot: not in the picture that the feedback window takes, and pressing here doesn't close an open list
    <div className={'tour' + (spot ? '' : ' plain')} data-no-shot>
      {around && <div className={step.press ? 'tour-spot press' : 'tour-spot'} style={around} onClick={step.press ? forward : undefined} />}
      <div ref={card} className="tour-card" role="dialog" aria-modal="true" aria-label={`${chapter.name}: ${step.title}`} style={cardPlace(spot, cardHeight)}>
        <div className="tour-head">
          <button className="link" onClick={onMenu}>לכל השלבים</button>
          <span className="muted">{chapter.name} · הדגמה</span>
          <button className="icon" onClick={onClose} aria-label="סגירת ההדרכה">✕</button>
        </div>
        <div className="tour-bar" role="img" aria-label={`${at + 1} מתוך ${chapter.steps.length}`}>
          {chapter.steps.map((s, n) => <i key={n} className={n <= at ? 'on' : ''} title={s.title} />)}
        </div>
        <div aria-live="polite">
          <h2>{step.title}</h2>
          <p>{step.text}</p>
          {isForOthers && <p className="muted">הכפתור הזה לא מופיע אצלכם. הוא רק למי שיש הרשאה לזה, למשל רש״צ או מנטור.</p>}
        </div>
        <div className="actions">
          <button ref={next} className="primary" onClick={forward}>{isLast ? 'סיום השלב' : 'הבא'}</button>
          {at > 0 && <button onClick={onBack}>הקודם</button>}
        </div>
      </div>
    </div>
  );
}

/** With something lit up in a window, the card leaves the whole window in view when there is room outside it. With nothing lit up it is in the middle. */
function cardPlace(spot: Spot | null, cardHeight: number): CSSProperties {
  const screenWidth = window.innerWidth;
  const width = Math.min(CARD_WIDTH, screenWidth - 2 * EDGE);
  if (!spot) return { width, top: '50%', left: (screenWidth - width) / 2, translate: '0 -50%' };
  const { box } = spot;
  const left = Math.min(Math.max(box.x + box.width / 2 - width / 2, EDGE), screenWidth - width - EDGE);
  const size = { width, height: cardHeight, left };
  const place = (spot.window && (beside(spot.window, box, size) ?? underOrAbove(spot.window, size)))
    ?? underOrAbove(box, size) ?? beside(box, box, size) ?? { left, bottom: EDGE };   // over the end of something as big as the screen
  return { width, ...place };
}

interface Size { width: number; height: number; left: number }

function underOrAbove(what: DOMRect, { height, left }: Size): CSSProperties | null {
  const room = height + GAP + EDGE;
  if (window.innerHeight - what.bottom >= room) return { left, top: what.bottom + GAP };
  if (what.top >= room) return { left, bottom: window.innerHeight - what.top + GAP };
  return null;
}

function beside(what: DOMRect, level: DOMRect, { width, height }: Size): CSSProperties | null {
  const room = width + GAP + EDGE;
  const top = Math.min(Math.max(level.y, EDGE), window.innerHeight - height - EDGE);
  if (what.left >= room) return { left: what.left - GAP - width, top };
  if (window.innerWidth - what.right >= room) return { left: what.right + GAP, top };
  return null;
}
