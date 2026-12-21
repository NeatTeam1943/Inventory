import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { api } from '../lib/api';
import { Icon } from './Brand';
import { ErrorBox, Field, Modal, useAction } from './ui';

// "Feedback" button: takes a screenshot of what is on screen, lets you draw on
// it, and sends it with a title and text. A GitHub workflow turns it into an
// issue in the project (the sender needs no GitHub account).

const MAX_W = 1600;

async function captureScreen(): Promise<HTMLCanvasElement> {
  const { domToCanvas } = await import('modern-screenshot');   // only loaded when used
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const full = await domToCanvas(document.body, {
    scale,
    filter: (n) => !(n instanceof HTMLElement && n.dataset.noShot !== undefined),
    backgroundColor: getComputedStyle(document.body).backgroundColor,
  });
  // keep what the person sees (the viewport), not the whole long page
  const out = document.createElement('canvas');
  const k = Math.min(1, MAX_W / (window.innerWidth * scale));
  out.width = Math.round(window.innerWidth * scale * k);
  out.height = Math.round(window.innerHeight * scale * k);
  out.getContext('2d')!.drawImage(full, window.scrollX * scale, window.scrollY * scale,
    window.innerWidth * scale, window.innerHeight * scale, 0, 0, out.width, out.height);
  return out;
}

export function FeedbackButton() {
  const [shot, setShot] = useState<HTMLCanvasElement | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try { setShot(await captureScreen()); } catch { setShot(null); }   // no screenshot is fine
    finally { setBusy(false); setOpen(true); }
  };
  return (
    <>
      <button className="icon-btn feedback-btn" data-no-shot onClick={start} disabled={busy} title="משוב / דיווח על בעיה" aria-label="משוב">
        <Icon name="feedback" size={19} /><span className="hide-sm">{busy ? 'מצלם…' : 'משוב'}</span>
      </button>
      {open && <FeedbackDialog shot={shot} onClose={() => { setOpen(false); setShot(null); }} />}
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

  // repaint: screenshot + red strokes
  useEffect(() => {
    const c = canvas.current;
    if (!c || !shot) return;
    c.width = shot.width; c.height = shot.height;
    const g = c.getContext('2d')!;
    g.drawImage(shot, 0, 0);
    g.strokeStyle = '#e53935'; g.lineWidth = Math.max(4, shot.width / 220); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of strokes) {
      g.beginPath();
      s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      if (s.length === 1) g.lineTo(s[0].x + 0.1, s[0].y);
      g.stroke();
    }
  }, [shot, strokes]);

  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - b.left) * (e.currentTarget.width / b.width), y: (e.clientY - b.top) * (e.currentTarget.height / b.height) };
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = [at(e)];
    setStrokes((s) => [...s, drawing.current!]);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    drawing.current.push(at(e));
    setStrokes((s) => [...s.slice(0, -1), [...drawing.current!]]);
  };
  const up = () => { drawing.current = null; };

  const send = () => a.run(async () => {
    const img = withShot && canvas.current ? canvas.current.toDataURL('image/jpeg', 0.82) : null;
    const id = await api.sendFeedback(title.trim(), body.trim() || null, window.location.hash || '#/', img);
    setSent(id);
  });

  if (sent != null) {
    return (
      <Modal title="תודה!" onClose={onClose}>
        <p>המשוב נשלח (#{sent}). תוך כמה דקות הוא יופיע כ-issue בפרויקט ב-GitHub, עם השם שלך והתמונה.</p>
        <div className="actions"><button className="primary" onClick={onClose}>סגירה</button></div>
      </Modal>
    );
  }
  return (
    <Modal title="משוב / דיווח על בעיה" onClose={onClose}>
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
        <button className="primary" disabled={a.busy || title.trim().length < 3} onClick={send}>{a.busy ? 'שולח…' : 'שליחה'}</button>
        <button onClick={onClose}>ביטול</button>
      </div>
    </Modal>
  );
}
