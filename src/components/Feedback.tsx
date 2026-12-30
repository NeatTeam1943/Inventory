import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../lib/api';
import { takeOpenSelect, watchSelects } from '../lib/openSelect';
import { Icon } from './Brand';
import { ErrorBox, FEEDBACK_EVENT, Field, keepFocus, Modal, useAction } from './ui';

// "Feedback" button: takes a screenshot of what is on screen, lets you draw on
// it, and sends it with a title and text. A GitHub workflow turns it into an
// issue in the project (the sender needs no GitHub account).

const MAX_W = 1600;

// Fixed and sticky things (the header, the phone tab bar, an open window) are
// drawn where the person sees them: the copy of the page is not scrolled, so
// they are pinned to their on-screen place in it.
function pinFixed(): () => void {
  const tagged: HTMLElement[] = [];
  for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
    const pos = getComputedStyle(el).position;
    if (pos !== 'fixed' && pos !== 'sticky') continue;
    const r = el.getBoundingClientRect();
    if (pos === 'fixed') {
      el.dataset.shotPin = [r.left + window.scrollX, r.top + window.scrollY, r.width, r.height].map(Math.round).join(',');
    } else {
      // sticky keeps its place in the page: shift it by how far it is stuck
      const { position, inset } = el.style;
      Object.assign(el.style, { position: 'relative', inset: 'auto' });
      const natural = el.getBoundingClientRect().top;
      Object.assign(el.style, { position, inset });
      const dy = Math.round(r.top - natural);
      if (!dy) continue;
      el.dataset.shotShift = String(dy);
    }
    tagged.push(el);
  }
  // the copy shows a list's first option unless the chosen one is marked (issue 47)
  for (const el of Array.from(document.body.querySelectorAll('select'))) { el.dataset.shotPicked = String(el.selectedIndex); tagged.push(el); }
  // the same for tick boxes, which are copied as they were when the page opened (issue 119)
  for (const el of Array.from(document.body.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))) { el.dataset.shotTicked = el.checked ? '1' : '0'; tagged.push(el); }
  return () => tagged.forEach((el) => { delete el.dataset.shotPin; delete el.dataset.shotShift; delete el.dataset.shotPicked; delete el.dataset.shotTicked; });
}

function placePinned(root: Node) {
  if (!(root instanceof HTMLElement)) return;
  const body = root.querySelector('body') ?? root;
  for (const el of [root, body]) Object.assign(el.style, { overflow: 'visible', height: 'auto' });   // no scrollbars, nothing clipped
  body.style.transform = 'none';   // the page's own scroll is handled by the crop, only inner scrolling is copied
  for (const el of Array.from(root.querySelectorAll<HTMLSelectElement>('select[data-shot-picked]'))) {
    Array.from(el.querySelectorAll('option')).forEach((o, i) => o.toggleAttribute('selected', i === Number(el.dataset.shotPicked)));
  }
  for (const el of Array.from(root.querySelectorAll<HTMLInputElement>('input[data-shot-ticked]'))) {
    el.toggleAttribute('checked', el.dataset.shotTicked === '1');
    el.checked = el.dataset.shotTicked === '1';
  }
  // The pictures are public (issues of an open repository): no email addresses in them.
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-private]'))) {
    if (el instanceof HTMLInputElement) { el.value = ''; el.removeAttribute('value'); } else el.textContent = '•••';
  }
  const noBars = document.createElement('style');   // scrollable windows: no scrollbars in the picture
  noBars.textContent = '*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}';
  body.appendChild(noBars);
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-shot-pin]'))) {
    const [x, y, w, h] = el.dataset.shotPin!.split(',');
    Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px',
      right: 'auto', bottom: 'auto', margin: '0', transform: 'none' });
    body.appendChild(el);   // page coordinates, whatever it was inside (the copy keeps its styles inline)
  }
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-shot-shift]'))) {
    Object.assign(el.style, { position: 'relative', inset: 'auto', insetBlock: 'auto', translate: `0 ${el.dataset.shotShift}px` });
  }
}

// A live camera can't be copied: the screenshot library waits forever for the copy to
// reach the same moment, so the feedback window never opened (issue 81). A plain box takes
// its place while the picture is taken. What the camera sees is left out on purpose: the
// pictures are public, and people may be in the frame.
function coverVideos(): () => void {
  const undo = Array.from(document.querySelectorAll('video')).map((v) => {
    const box = document.createElement('canvas');
    const { width, height } = v.getBoundingClientRect();
    box.width = Math.max(1, Math.round(width)); box.height = Math.max(1, Math.round(height));
    box.className = v.className;
    const g = box.getContext('2d')!;
    g.fillStyle = '#26303d'; g.fillRect(0, 0, box.width, box.height);
    g.fillStyle = '#ffffff'; g.font = '500 16px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText('כאן המצלמה (לא מצולמת)', box.width / 2, box.height / 2);
    const before = v.getAttribute('style');
    Object.assign(v.style, { position: 'absolute', opacity: '0', pointerEvents: 'none' });   // not display:none, which can stop the camera
    v.before(box);
    return () => { box.remove(); if (before === null) v.removeAttribute('style'); else v.setAttribute('style', before); };
  });
  return () => undo.forEach((f) => f());
}

// Feedback without a picture is better than a button that never answers.
const GIVE_UP_MS = 12_000;
const orGiveUp = <T,>(p: Promise<T>) => {
  let timer: number;
  return Promise.race([p, new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('screenshot timed out')), GIVE_UP_MS); })])
    .finally(() => window.clearTimeout(timer));
};

async function captureScreen(): Promise<HTMLCanvasElement> {
  const drawOpenList = takeOpenSelect();   // before anything moves
  const { domToCanvas } = await import('modern-screenshot');   // only loaded when used
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const bg = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor)
    .find((c) => c && c !== 'transparent' && !c.startsWith('rgba(0, 0, 0, 0')) ?? '#ffffff';
  const uncover = coverVideos();
  const unpin = pinFixed();
  let full: HTMLCanvasElement;
  try {
    full = await orGiveUp(domToCanvas(document.documentElement, {
      scale,
      // the page can be shorter than the window: capture at least a full window
      width: document.documentElement.clientWidth,
      height: Math.max(document.documentElement.scrollHeight, window.scrollY + window.innerHeight),
      filter: (n) => !(n instanceof HTMLElement && (n.dataset.noShot !== undefined || n instanceof HTMLVideoElement)),
      backgroundColor: bg,
      onCloneNode: placePinned,
      features: { restoreScrollPosition: true },   // a window scrolled down is pictured scrolled down (issue 48)
    }));
  } finally { unpin(); uncover(); }
  // keep what the person sees (the viewport), not the whole long page
  const out = document.createElement('canvas');
  const k = Math.min(1, MAX_W / (window.innerWidth * scale));
  out.width = Math.round(window.innerWidth * scale * k);
  out.height = Math.round(window.innerHeight * scale * k);
  const g = out.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(full, window.scrollX * scale, window.scrollY * scale,
    window.innerWidth * scale, window.innerHeight * scale, 0, 0, out.width, out.height);
  if (drawOpenList) {
    g.scale(scale * k, scale * k);
    drawOpenList(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  return out;
}

export function FeedbackButton() {
  const [shot, setShot] = useState<HTMLCanvasElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (busy || open) return;
    setBusy(true);
    try { setShot(await captureScreen()); } catch { setShot(null); }   // no screenshot is fine
    finally { setBusy(false); setOpen(true); }
  };
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    const on = () => { void startRef.current(); };
    window.addEventListener(FEEDBACK_EVENT, on);
    return () => window.removeEventListener(FEEDBACK_EVENT, on);
  }, []);
  useEffect(watchSelects, []);
  return (
    <>
      <button className="icon-btn feedback-btn" data-no-shot onMouseDown={keepFocus} onClick={start} disabled={busy} title="משוב / דיווח על בעיה" aria-label="משוב">
        <Icon name="feedback" size={19} /><span className="hide-sm">{busy ? 'מצלם…' : 'משוב'}</span>
      </button>
      {/* on <body>, so it opens above any window that is already open */}
      {open && createPortal(<FeedbackDialog shot={shot} onClose={() => { setOpen(false); setShot(null); }} />, document.body)}
    </>
  );
}

function FeedbackDialog({ shot, onClose }: { shot: HTMLCanvasElement | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [withShot, setWithShot] = useState(Boolean(shot));
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const drawing = useRef<{ x: number; y: number }[] | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const a = useAction();

  // Full repaint (screenshot + red strokes): only when a stroke ends, on undo
  // or clear. While drawing, only the new bit of line is drawn, so a fast
  // mouse (hundreds of moves a second) doesn't redraw the whole picture each
  // time, which froze the page and made it go white (issue 16).
  const pen = (g: CanvasRenderingContext2D) => {
    g.strokeStyle = '#e53935'; g.lineWidth = Math.max(4, (shot?.width ?? 800) / 220); g.lineCap = 'round'; g.lineJoin = 'round';
  };
  useEffect(() => {
    const c = canvas.current;
    if (!c || !shot) return;
    if (c.width !== shot.width || c.height !== shot.height) { c.width = shot.width; c.height = shot.height; }
    const g = c.getContext('2d')!;
    g.drawImage(shot, 0, 0);
    pen(g);
    for (const st of strokes) {
      g.beginPath();
      st.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      if (st.length === 1) g.lineTo(st[0].x + 0.1, st[0].y);
      g.stroke();
    }
  }, [shot, strokes, withShot]);   // withShot: the canvas is new when the photo is turned back on

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const c = e.currentTarget;   // kept inside the picture when the mouse goes past its edge
    return { x: Math.min(c.width, Math.max(0, (e.clientX - b.left) * (c.width / b.width))),
             y: Math.min(c.height, Math.max(0, (e.clientY - b.top) * (c.height / b.height))) };
  };
  const segment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    pen(g);
    g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x + (from.x === to.x && from.y === to.y ? 0.1 : 0), to.y); g.stroke();
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported: fine */ }
    const p = at(e);
    drawing.current = [p];
    segment(p, p);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drawing.current;
    if (!d) return;
    const p = at(e);
    const last = d[d.length - 1];
    if (Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < 2) return;   // ignore tiny moves
    d.push(p);
    segment(last, p);
  };
  const up = () => {
    const d = drawing.current;
    drawing.current = null;
    if (d) setStrokes((st) => [...st, d]);
  };

  const send = () => a.run(async () => {
    const img = withShot && canvas.current ? canvas.current.toDataURL('image/jpeg', 0.82) : null;
    const id = await api.sendFeedback(title.trim(), body.trim() || null, window.location.hash || '#/', img);
    setSent(id);
  });

  if (sent != null) {
    return (
      <Modal title="תודה!" onClose={onClose} isFeedback>
        <p>המשוב נשלח (#{sent}). תוך כמה דקות הוא יופיע כ-issue בפרויקט ב-GitHub, עם השם שלך והתמונה.</p>
        <div className="actions"><button className="primary" onClick={onClose}>סגירה</button></div>
      </Modal>
    );
  }
  return (
    <Modal title="משוב / דיווח על בעיה" onClose={onClose} isFeedback>
      <Field label="כותרת *"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="מה קרה? למשל: הכפתור הזזה לא עובד" maxLength={120} autoFocus /></Field>
      <Field label="פרטים"><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="מה עשית, מה ציפית שיקרה, ומה קרה בפועל" maxLength={5000} /></Field>
      {shot ? (
        <>
          <label className="check"><input type="checkbox" checked={withShot} onChange={(e) => setWithShot(e.target.checked)} /> לצרף צילום מסך</label>
          {withShot && (
            <div className="shot">
              <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
              <div className="inline">
                <small className="muted">מציירים על התמונה כדי לסמן איפה הבעיה.</small>
                {strokes.length > 0 && <>
                  <button type="button" className="link" onClick={() => setStrokes((s) => s.slice(0, -1))}>ביטול קו</button>
                  <button type="button" className="link" onClick={() => setStrokes([])}>ניקוי</button>
                </>}
              </div>
            </div>
          )}
        </>
      ) : <p className="muted">לא הצלחנו לצלם את המסך. אפשר לשלוח גם בלי.</p>}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !title.trim()} onClick={send}>{a.busy ? 'שולח…' : 'שליחה'}</button>
        <button onClick={onClose}>ביטול</button>
        {!title.trim() && <small className="muted">כדי לשלוח צריך לכתוב כותרת.</small>}
      </div>
    </Modal>
  );
}
