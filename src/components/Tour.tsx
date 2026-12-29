import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { chapterOf, chapters, type Chapter } from '../lib/guide';
import { useLoad, useSession } from '../lib/session';
import { Icon } from './Brand';
import { InstallButton } from './Install';
import { Modal } from './ui';

// The guide to the site, for someone new or someone who forgot (issue 84). A window lists its
// chapters; each one is a few steps on the real pages. It opens by itself once per browser, only
// on the parts page, so a scanned label is never interrupted; the "?" button in the header opens
// it again. It only shows things: nothing is pressed or changed.
const SEEN = 'teamlay-tour-seen';
const DONE = 'teamlay-guide-done';   // the chapters that were finished, in this browser
const readDone = () => (localStorage.getItem(DONE) ?? '').split(',').filter(Boolean);

export function TourButton() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (pathname === '/' && !localStorage.getItem(SEEN)) setOpen(true);
    // only where the visit starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} title="הדרכה" aria-label="הדרכה"><Icon name="help" size={19} /></button>
      {open && createPortal(<Guide onClose={() => { localStorage.setItem(SEEN, '1'); setOpen(false); }} />, document.body)}
    </>
  );
}

function Guide({ onClose }: { onClose: () => void }) {
  const { can, itemTypes, locations } = useSession();
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const cameFrom = useRef(pathname + search);
  const [isNew] = useState(() => !localStorage.getItem(SEEN));
  const [done, setDone] = useState(readDone);
  const [running, setRunning] = useState<Chapter | null>(null);
  // for the examples; without them (no network) the guide has fewer steps
  const items = useLoad(() => api.summary(), [], 'summary');
  const lists = useLoad(() => api.packingLists(), [], 'packing-lists');
  const ready = !!(items.data || items.error) && !!(lists.data || lists.error);
  const list = useMemo(() => chapters({ can, itemTypes, locations, items: items.data ?? [], lists: lists.data ?? [] }),
    [can, itemTypes, locations, items.data, lists.data]);

  const back = useCallback(() => nav(cameFrom.current, { replace: true }), [nav]);
  const leave = useCallback(() => { back(); onClose(); }, [back, onClose]);
  const finish = useCallback((id: string) => {
    const now = [...new Set([...readDone(), id])];
    localStorage.setItem(DONE, now.join(','));
    setDone(now);
    setRunning(null);
    back();
  }, [back]);

  useEffect(() => {
    if (running) return;   // a running chapter has its own keys
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [running, onClose]);

  if (running) return <Tour chapter={running} onMenu={() => { setRunning(null); back(); }} onFinish={() => finish(running.id)} onClose={leave} />;

  const here = chapterOf(cameFrom.current);
  const next = list.find((c) => !done.includes(c.id));
  const count = list.filter((c) => done.includes(c.id)).length;
  return (
    <Modal title={isNew && !count ? 'ברוכים הבאים ל-TeaMlay' : 'הדרכה'} onClose={onClose}>
      <p className="guide-intro">
        {!next ? 'סיימתם את כל ההדרכה. אפשר לחזור לכל שלב מתי שרוצים.'
          : count ? `סיימתם ${count} מתוך ${list.length} שלבים.`
          : 'כאן רואים מה יש בסדנה, כמה יש ואיפה זה. ההדרכה מחולקת לשלבים קצרים, ואפשר לבחור רק את מה שצריך.'}
      </p>
      <ol className="guide-list">
        {list.map((c, i) => (
          <li key={c.id}>
            <button type="button" className={'guide-row' + (done.includes(c.id) ? ' done' : '')} disabled={!ready} onClick={() => setRunning(c)}>
              <span className="guide-num" aria-hidden="true">{done.includes(c.id) ? '✓' : i + 1}</span>
              <span className="guide-text">
                <strong>{c.name}</strong>
                <span className="muted">{c.about}</span>
              </span>
              {!isNew && c.id === here && <span className="guide-here">על הדף הזה</span>}
              {done.includes(c.id) && <span className="sr-only">הושלם</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="actions guide-actions">
        {next && <button className="primary" autoFocus disabled={!ready} onClick={() => setRunning(next)}>{count ? `ממשיכים: ${next.name}` : 'מתחילים'}</button>}
        <button className={next ? 'link' : 'primary'} onClick={onClose}>{!next ? 'סיום' : count ? 'סגירה' : 'לא עכשיו'}</button>
        <InstallButton />
      </div>
      {isNew && !count && <p className="muted guide-later">אפשר לפתוח את ההדרכה שוב בכפתור סימן השאלה למעלה.</p>}
    </Modal>
  );
}

const GAP = 16, EDGE = 12;

function Tour({ chapter, onMenu, onFinish, onClose }: { chapter: Chapter; onMenu: () => void; onFinish: () => void; onClose: () => void }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [i, setI] = useState(0);
  const [spot, setSpot] = useState<DOMRect | null>(null);
  const [cardHeight, setCardHeight] = useState(200);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const shownPage = useRef('');
  const step = chapter.steps[i];
  const last = i === chapter.steps.length - 1;
  const forward = useCallback(() => (last ? onFinish() : setI((n) => n + 1)), [last, onFinish]);

  useEffect(() => {
    if (shownPage.current !== step.page) { nav(step.page, { replace: true }); window.scrollTo(0, 0); }
    shownPage.current = step.page;
    next.current?.focus({ preventScroll: true });
  }, [step, nav]);

  // the page behind can't be reached with the keyboard either
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    root.inert = true;
    return () => { root.inert = false; };
  }, []);

  // The page behind may still be loading, so its place is checked again and again. What is
  // further down the page is scrolled to, also when a photo above it loads and pushes it away.
  const onPage = pathname === step.page;
  useLayoutEffect(() => {
    let found = 0;
    const look = () => {
      const el = onPage ? [step.at].flat().flatMap((s) => [...document.querySelectorAll(s)]).find((x) => x.getBoundingClientRect().width > 0) : undefined;
      let r = el?.getBoundingClientRect() ?? null;
      if (el && r) {
        found ||= Date.now();
        const fixed = !!el.closest('.top');
        if (!fixed && Date.now() - found < 3000 && (r.top < 70 || r.bottom > window.innerHeight - 70)) {
          el.scrollIntoView({ block: r.height > window.innerHeight / 2 ? 'start' : 'center' });
          r = el.getBoundingClientRect();
        }
      }
      const now = r;
      setSpot((p) => (!now ? null : p && p.x === now.x && p.y === now.y && p.width === now.width && p.height === now.height ? p : now));
    };
    look();
    const timer = window.setInterval(look, 200);
    window.addEventListener('resize', look);
    return () => { window.clearInterval(timer); window.removeEventListener('resize', look); };
  }, [step, onPage]);

  useLayoutEffect(() => { if (card.current) setCardHeight(card.current.offsetHeight); }, [step, spot]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') forward();   // the site runs from right to left
      else if (e.key === 'ArrowRight') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, forward]);

  const W = window.innerWidth, H = window.innerHeight, width = Math.min(340, W - 2 * EDGE);
  const room = cardHeight + GAP + EDGE;
  const place = !spot ? { top: '50%', left: (W - width) / 2, translate: '0 -50%' } : {
    left: Math.min(Math.max(spot.x + spot.width / 2 - width / 2, EDGE), W - width - EDGE),
    // under it, or above it, or over the end of something as tall as the screen
    ...(H - spot.bottom >= room ? { top: spot.bottom + GAP } : spot.top >= room ? { bottom: H - spot.top + GAP } : { bottom: EDGE }),
  };
  return (
    <div className={'tour' + (spot ? '' : ' plain')}>
      {spot && <div className="tour-spot" style={{ left: spot.x - 5, top: spot.y - 5, width: spot.width + 10, height: spot.height + 10 }} />}
      <div ref={card} className="tour-card" role="dialog" aria-modal="true" aria-label={`${chapter.name}: ${step.title}`} style={{ width, ...place }}>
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
          <button ref={next} className="primary" onClick={forward}>{last ? 'סיום השלב' : 'הבא'}</button>
          {i > 0 && <button onClick={() => setI(i - 1)}>הקודם</button>}
        </div>
      </div>
    </div>
  );
}
