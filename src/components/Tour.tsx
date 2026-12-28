import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Brand';
import { InstallButton } from './Install';

// A short tour of the real pages for someone new (issue 84). It opens by itself once per
// browser, only on the parts page, so a scanned label is never interrupted; the "?" button
// in the header opens it again. It only shows things: nothing is pressed or changed.
const SEEN = 'teamlay-tour-seen';

interface Step { page: string; at?: string; title: string; text: string }
const STEPS: Step[] = [
  { page: '/', title: 'ברוכים הבאים ל-TeaMlay', text: 'כאן רואים מה יש בסדנה, כמה יש ואיפה זה נמצא. סיור של דקה, ואפשר לדלג.' },
  { page: '/', at: '.toolbar .search', title: 'מחפשים חלק', text: 'כותבים שם או מק״ט. לחיצה על חלק ברשימה מראה איפה הוא, גם על התמונה של הארון.' },
  { page: '/', at: 'table.parts thead', title: 'כמה יש', text: '״זמין״ הוא מה שאפשר לקחת עכשיו. ״בשימוש״ הוא מה שכבר על רובוט, בפרויקט או בארגז.' },
  { page: '/', at: '.scan-link', title: 'לוקחים חלק', text: 'סורקים בטלפון את התווית שעל הארון, ובוחרים כמה לוקחים ולאן. כך כולם יודעים איפה החלק.' },
  { page: '/locations', at: '.mainnav a[href="#/locations"]', title: 'מקומות', text: 'כל הארונות, הרובוטים והארגזים. נכנסים למקום ורואים מה יש בו ובאיזו מגירה.' },
  { page: '/away', at: '.mainnav a[href="#/away"]', title: 'מחזירים חלק', text: 'כאן כל מה שלא נמצא במקום הקבוע שלו. סיימתם עם חלק? מחזירים אותו לארון ולוחצים ״החזרה״.' },
  { page: '/packing', at: '.mainnav a[href="#/packing"]', title: 'צ׳קליסטים', text: 'רשימות אריזה לתחרות או לכל יציאה אחרת: מסמנים מה נארז, ובסוף מה חזר.' },
  { page: '/', at: '.top .feedback-btn', title: 'משהו לא עובד?', text: 'לוחצים על משוב, מסמנים על צילום המסך וכותבים מה קרה. את הסיור אפשר לפתוח שוב בכפתור סימן השאלה.' },
];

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
      <button className="icon-btn" onClick={() => setOpen(true)} title="סיור באתר" aria-label="סיור באתר"><Icon name="help" size={19} /></button>
      {open && createPortal(<Tour onClose={() => { localStorage.setItem(SEEN, '1'); setOpen(false); }} />, document.body)}
    </>
  );
}

function Tour({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const cameFrom = useRef(pathname + search);
  const [i, setI] = useState(0);
  const [spot, setSpot] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = STEPS[i];

  const close = useCallback(() => { nav(cameFrom.current, { replace: true }); onClose(); }, [nav, onClose]);

  useEffect(() => { nav(step.page, { replace: true }); window.scrollTo(0, 0); next.current?.focus(); }, [step, nav]);

  // the page behind may still be loading, so its place is checked again and again
  useLayoutEffect(() => {
    const look = () => {
      const r = step.at ? document.querySelector(step.at)?.getBoundingClientRect() : null;
      setSpot((p) => (!r || !r.width ? null : p && p.x === r.x && p.y === r.y && p.width === r.width && p.height === r.height ? p : r));
    };
    look();
    const timer = window.setInterval(look, 200);
    window.addEventListener('resize', look);
    return () => { window.clearInterval(timer); window.removeEventListener('resize', look); };
  }, [step]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]);

  const last = i === STEPS.length - 1;
  const W = window.innerWidth, width = Math.min(340, W - 24);
  const place = !spot ? { top: '50%', left: (W - width) / 2, translate: '0 -50%' } : {
    left: Math.min(Math.max(spot.x + spot.width / 2 - width / 2, 12), W - width - 12),
    ...(spot.y + spot.height / 2 < window.innerHeight / 2 ? { top: spot.bottom + 16 } : { bottom: window.innerHeight - spot.top + 16 }),
  };
  return (
    <div className={'tour' + (spot ? '' : ' plain')}>
      {spot && <div className="tour-spot" style={{ left: spot.x - 5, top: spot.y - 5, width: spot.width + 10, height: spot.height + 10 }} />}
      <div className="tour-card" role="dialog" aria-modal="true" aria-label={step.title} style={{ width, ...place }}>
        <h2>{step.title}</h2>
        <p aria-live="polite">{step.text}</p>
        <div className="actions">
          <button ref={next} className="primary" onClick={() => (last ? close() : setI(i + 1))}>{last ? 'סיום' : i === 0 ? 'מתחילים' : 'הבא'}</button>
          {i > 0 && <button onClick={() => setI(i - 1)}>הקודם</button>}
          {last && <InstallButton />}
          {!last && <button className="link" onClick={close}>דילוג</button>}
          <small className="muted tour-count" dir="ltr">{i + 1} / {STEPS.length}</small>
        </div>
      </div>
    </div>
  );
}
