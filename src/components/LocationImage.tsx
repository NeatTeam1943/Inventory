import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Rect } from '../lib/types';

// An area on the left half of the photo opens its full name to the right, so the name stays on the photo.
const side = (r: Rect) => (r.x + r.w / 2 < 0.5 ? ' on-left' : '');

export interface Mark { key: string; rect: Rect; label: string; title?: string; content?: boolean; active?: boolean; dim?: boolean; place?: boolean; onClick?: () => void }

// A location photo with highlighted squares on it. `onEmpty`: a click on the photo outside every square.
export function LocationImage({ src, marks, alt, onEmpty }: { src: string | null; marks: Mark[]; alt: string; onEmpty?: () => void }) {
  if (!src) return <div className="noimg">אין תמונה למקום הזה</div>;
  return (
    <div className="locimg">
      <img src={src} alt={alt} onClick={onEmpty} style={onEmpty && { cursor: 'pointer' }} />
      {marks.map((m) => (
        <button
          key={m.key}
          className={'mark' + (m.active ? ' active' : '') + (m.dim ? ' dim' : '') + (m.place ? ' place' : '') + (m.content ? ' content' : '') + side(m.rect)}
          style={{ left: `${m.rect.x * 100}%`, top: `${m.rect.y * 100}%`, width: `${m.rect.w * 100}%`, height: `${m.rect.h * 100}%` }}
          title={m.title ?? m.label}
          aria-label={m.title ?? m.label}
          onClick={m.onClick}
        >
          {m.label && <span dir={m.content ? 'auto' : undefined}>{m.label}</span>}
        </button>
      ))}
    </div>
  );
}

// ---- changing a square that is already drawn, like a picture in PowerPoint (issue 82):
// dragging a corner or a side resizes it, dragging its middle moves it.
type Point = { x: number; y: number };
const GRIPS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
type Grip = (typeof GRIPS)[number] | 'move';
interface Edit { grip: Grip; from: Point; was: Rect; rect: Rect }
const MIN_SIDE = 0.015;

const Grips = () => <i className="grips" aria-hidden="true">{GRIPS.map((g) => <i key={g} className={'grip ' + g} data-grip={g} />)}</i>;
const gripAt = (e: PointerEvent) => ((e.target as HTMLElement).closest<HTMLElement>('[data-grip]')?.dataset.grip as Grip | undefined) ?? null;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
function changed({ grip, from, was }: Edit, to: Point): Rect {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (grip === 'move') return { ...was, x: clamp(was.x + dx, 0, 1 - was.w), y: clamp(was.y + dy, 0, 1 - was.h) };
  let l = was.x, t = was.y, r = was.x + was.w, b = was.y + was.h;
  if (grip.includes('w')) l = clamp(l + dx, 0, r - MIN_SIDE);
  if (grip.includes('e')) r = clamp(r + dx, l + MIN_SIDE, 1);
  if (grip.includes('n')) t = clamp(t + dy, 0, b - MIN_SIDE);
  if (grip.includes('s')) b = clamp(b + dy, t + MIN_SIDE, 1);
  return { x: l, y: t, w: r - l, h: b - t };
}

// Draw one rectangle on the photo (desktop: drag; touch works too).
export function RectPicker({ src, value, onChange, hint = 'גוררים על התמונה כדי לסמן איפה החלק נמצא.', others }: { src: string; value: Rect | null; onChange: (r: Rect | null) => void; hint?: string; others?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);
  const pos = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };
  const rectOf = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
  });
  const [edit, setEdit] = useState<Edit | null>(null);
  const shown = draft ?? edit?.rect ?? value;
  return (
    <div>
      <div
        ref={box}
        className="locimg picker"
        onPointerDown={(e) => {
          if (!gripAt(e) && (e.target as HTMLElement).closest('.mark')) return;   // one of `others`: a tap picks it
          const p = pos(e), grip = gripAt(e);
          e.currentTarget.setPointerCapture(e.pointerId);
          if (grip && value) { setEdit({ grip, from: p, was: value, rect: value }); return; }
          setStart(p); setDraft({ ...p, w: 0, h: 0 });
        }}
        onPointerMove={(e) => {
          if (edit) setEdit({ ...edit, rect: changed(edit, pos(e)) });
          else if (start) setDraft(rectOf(start, pos(e)));
        }}
        onPointerCancel={() => { setStart(null); setDraft(null); setEdit(null); }}
        onPointerUp={(e) => {
          if (edit) { setEdit(null); onChange(round(changed(edit, pos(e)))); return; }
          if (!start) return;
          const r = rectOf(start, pos(e));
          setStart(null); setDraft(null);
          if (r.w > 0.01 && r.h > 0.01) onChange(round(r));
        }}
      >
        <img src={src} alt="" draggable={false} />
        {others}
        {shown && (
          <div className="mark active" data-grip={draft ? undefined : 'move'} style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%`, width: `${shown.w * 100}%`, height: `${shown.h * 100}%` }}>
            {!draft && <Grips />}
          </div>
        )}
      </div>
      <small>{value ? 'גוררים פינה או צד כדי לשנות גודל, ואת האמצע כדי להזיז.' : hint} {value && <button type="button" className="link" onClick={() => onChange(null)}>ניקוי הסימון</button>}</small>
    </div>
  );
}
const round = (r: Rect): Rect => ({ x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) });

// Shrink a photo so it fits the database column (< 300 KB as a JPEG data URL;
// thumbnails: small side, < 50 KB).
export async function compressImage(file: File, maxSide = 1400, maxChars = 300_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let side = maxSide;
    for (let q = 0.82; ; q -= 0.12) {
      const scale = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL('image/jpeg', Math.max(q, 0.4));
      if (data.length < maxChars) return data;
      if (q <= 0.4) { side = Math.round(side * 0.75); q = 0.94; }
      if (side < Math.min(300, maxSide / 2)) throw new Error('התמונה גדולה מדי');
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Several named areas on one photo (the places inside a place). Drag on the
// photo to add an area; every area stays drawn and numbered. Tap an area or
// its row to select it: then it can be resized and moved on the photo. Tapping
// an empty spot lets go of it.
export interface Area { key: string; id?: number; code: string; name: string; rect: Rect | null; auto?: boolean }

export function AreaEditor({ src, areas, onChange, newArea }: {
  src: string; areas: Area[]; onChange: (a: Area[]) => void; newArea: (n: number) => { code: string; name: string; auto?: boolean };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [sel, setSel] = useState<string | null>(null);        // highlighted, can be resized and moved
  const [target, setTarget] = useState<string | null>(null);  // the next box goes to this area
  const [edit, setEdit] = useState<(Edit & { key: string }) | null>(null);
  const pos = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };
  const rectOf = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
  });
  const finish = (e: PointerEvent) => {
    if (edit) {
      const rect = round(changed(edit, pos(e)));
      setEdit(null);
      if (JSON.stringify(rect) !== JSON.stringify(round(edit.was))) set(edit.key, { rect });
      return;
    }
    if (!start) return;
    const r = rectOf(start, pos(e));
    setStart(null); setDraft(null);
    if (r.w < MIN_SIDE || r.h < MIN_SIDE) { setSel(null); return; }   // a tap, not a box
    const rect = round(r);
    if (target && areas.some((a) => a.key === target)) {
      onChange(areas.map((a) => (a.key === target ? { ...a, rect } : a)));
      setSel(target);
    } else {
      const key = 'new-' + Date.now();
      onChange([...areas, { key, rect, ...newArea(areas.length + 1) }]);
      setSel(key);
    }
    setTarget(null);
  };
  // Many equal drawers without drawing each one (issue 83): the frame is the square that was
  // just drawn around them, or the whole photo. A saved area is never replaced, it may hold parts.
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(2);
  const frame = areas.find((a) => a.key === sel && !a.id && a.rect);
  const split = () => {
    const f = frame?.rect ?? { x: 0, y: 0, w: 1, h: 1 };
    const kept = areas.filter((a) => a !== frame);
    const w = f.w / cols, h = f.h / rows, stamp = Date.now();
    const cells = Array.from({ length: rows * cols }, (_, i) => ({
      key: `new-${stamp}-${i}`, ...newArea(kept.length + i + 1),
      // numbered like Hebrew is read: from the right, row after row
      rect: round({ x: f.x + (cols - 1 - (i % cols)) * w, y: f.y + Math.floor(i / cols) * h, w, h }),
    }));
    onChange([...kept, ...cells]);
    setSel(null); setTarget(null);
  };
  const size = (label: string, value: number, onSize: (n: number) => void) => (
    <label>{label} <input type="number" min="1" max="12" value={value} onChange={(e) => onSize(clamp(Math.round(Number(e.target.value)) || 1, 1, 12))} /></label>
  );
  const set = (key: string, patch: Partial<Area>) => onChange(areas.map((a) => (a.key === key ? { ...a, ...patch } : a)));
  const num = (key: string) => areas.findIndex((a) => a.key === key) + 1;
  return (
    <div className="area-editor">
      <div
        ref={box}
        className="locimg picker"
        onPointerDown={(e) => {
          const grip = gripAt(e), picked = areas.find((a) => a.key === sel);
          if (!grip && (e.target as HTMLElement).closest('.mark')) return;   // a tap selects it
          e.preventDefault();
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine */ }
          const p = pos(e);
          if (grip && picked?.rect) { setEdit({ key: picked.key, grip, from: p, was: picked.rect, rect: picked.rect }); return; }
          setStart(p); setDraft({ ...p, w: 0, h: 0 });
        }}
        onPointerMove={(e) => {
          if (edit) setEdit({ ...edit, rect: changed(edit, pos(e)) });
          else if (start) setDraft(rectOf(start, pos(e)));
        }}
        onPointerUp={finish}
        onPointerCancel={() => { setStart(null); setDraft(null); setEdit(null); }}
      >
        <img src={src} alt="" draggable={false} />
        {areas.filter((a) => a.rect).map((a) => {
          const at = edit?.key === a.key ? edit.rect : a.rect!;
          const free = sel === a.key && !target;   // can be resized and moved now
          return (
            // while an area is being marked again, the others don't get in the way of drawing
            <button type="button" key={a.key} className={'mark area' + (sel === a.key || target === a.key ? ' active' : '') + (target ? ' still' : '') + side(at)}
              style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, width: `${at.w * 100}%`, height: `${at.h * 100}%` }}
              data-grip={free ? 'move' : undefined} onClick={() => setSel(a.key)}>
              <span>{a.name || num(a.key)}</span>
              {free && <Grips />}
            </button>
          );
        })}
        {draft && <div className="mark active" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }} />}
      </div>
      <div className="area-side">
      <small className="muted">
        {target
          ? `גוררים על התמונה ריבוע עבור ${num(target)}. ${areas.find((a) => a.key === target)?.name ?? ''}`
          : areas.some((a) => a.key === sel && a.rect)
          ? 'גוררים פינה או צד של האזור המסומן כדי לשנות גודל, ואת האמצע כדי להזיז. לחיצה על מקום ריק בתמונה מבטלת את הבחירה.'
          : 'גוררים על התמונה ריבוע סביב כל מדף / מגירה / אזור. כל ריבוע הוא אזור במקום הזה, ואפשר לשים בו חלקים.'}
      </small>
      <div className="area-split">
        <strong>חלוקה למגירות, בלי לצייר כל אחת</strong>
        <div className="inline">
          {size('שורות', rows, setRows)}
          {size('טורים', cols, setCols)}
          <button type="button" onClick={split}>{frame ? 'חלוקת הריבוע' : 'חלוקת התמונה'}</button>
        </div>
        <small className="muted">{frame ? 'הריבוע המסומן יתחלק למגירות שוות.' : 'כל התמונה תתחלק למגירות שוות. אם יש מסגרת מסביב, קודם מציירים ריבוע אחד סביב כל המגירות.'}</small>
      </div>
      {areas.length > 0 && (
        <table className="plain areas">
          <tbody>
            {areas.map((a, i) => (
              <tr key={a.key} className={sel === a.key || target === a.key ? 'sel' : ''} onClick={() => setSel(a.key)}>
                <td className="nowrap">{i + 1}.</td>
                <td><input value={a.name} onChange={(e) => set(a.key, { name: e.target.value })} aria-label="שם" placeholder="שם" /></td>
                <td className="nowrap">
                  <button type="button" className={target === a.key ? 'primary' : ''} onClick={(e) => { e.stopPropagation(); setTarget(target === a.key ? null : a.key); }}>
                    {a.rect ? 'סימון מחדש' : 'לסמן'}
                  </button>{' '}
                  {(a.rect || !a.id) && (
                    <button type="button" className="link" onClick={(e) => { e.stopPropagation(); if (a.id) set(a.key, { rect: null }); else onChange(areas.filter((x) => x.key !== a.key)); }}>
                      {a.id ? 'הסרה' : 'מחיקה'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </div>
    </div>
  );
}
