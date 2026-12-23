import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Rect } from '../lib/types';

// An area on the left half of the photo opens its full name to the right, so the name stays on the photo.
const side = (r: Rect) => (r.x + r.w / 2 < 0.5 ? ' on-left' : '');

export interface Mark { key: string; rect: Rect; label: string; active?: boolean; dim?: boolean; place?: boolean; onClick?: () => void }

// A location photo with highlighted squares on it. `onEmpty`: a click on the photo outside every square.
export function LocationImage({ src, marks, alt, onEmpty }: { src: string | null; marks: Mark[]; alt: string; onEmpty?: () => void }) {
  if (!src) return <div className="noimg">אין תמונה למקום הזה</div>;
  return (
    <div className="locimg">
      <img src={src} alt={alt} onClick={onEmpty} style={onEmpty && { cursor: 'pointer' }} />
      {marks.map((m) => (
        <button
          key={m.key}
          className={'mark' + (m.active ? ' active' : '') + (m.dim ? ' dim' : '') + (m.place ? ' place' : '') + side(m.rect)}
          style={{ left: `${m.rect.x * 100}%`, top: `${m.rect.y * 100}%`, width: `${m.rect.w * 100}%`, height: `${m.rect.h * 100}%` }}
          title={m.label}
          onClick={m.onClick}
        >
          <span>{m.label}</span>
        </button>
      ))}
    </div>
  );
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
  const shown = draft ?? value;
  return (
    <div>
      <div
        ref={box}
        className="locimg picker"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = pos(e); setStart(p); setDraft({ ...p, w: 0, h: 0 }); }}
        onPointerMove={(e) => { if (start) setDraft(rectOf(start, pos(e))); }}
        onPointerUp={(e) => {
          if (!start) return;
          const r = rectOf(start, pos(e));
          setStart(null); setDraft(null);
          if (r.w > 0.01 && r.h > 0.01) onChange(round(r));
        }}
      >
        <img src={src} alt="" draggable={false} />
        {others}
        {shown && (
          <div className="mark active" style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%`, width: `${shown.w * 100}%`, height: `${shown.h * 100}%` }} />
        )}
      </div>
      <small>{hint} {value && <button type="button" className="link" onClick={() => onChange(null)}>ניקוי הסימון</button>}</small>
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
// its row to select it; drawing while one is selected redraws that one.
export interface Area { key: string; id?: number; code: string; name: string; rect: Rect | null; auto?: boolean }

export function AreaEditor({ src, areas, onChange, newArea }: {
  src: string; areas: Area[]; onChange: (a: Area[]) => void; newArea: (n: number) => { code: string; name: string; auto?: boolean };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [sel, setSel] = useState<string | null>(null);        // highlighted (no effect on drawing)
  const [target, setTarget] = useState<string | null>(null);  // the next box goes to this area
  const pos = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };
  const rectOf = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
  });
  const finish = (e: PointerEvent) => {
    if (!start) return;
    const r = rectOf(start, pos(e));
    setStart(null); setDraft(null);
    if (r.w < 0.015 || r.h < 0.015) return;   // a tap, not a box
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
  const set = (key: string, patch: Partial<Area>) => onChange(areas.map((a) => (a.key === key ? { ...a, ...patch } : a)));
  const num = (key: string) => areas.findIndex((a) => a.key === key) + 1;
  return (
    <div className="area-editor">
      <div
        ref={box}
        className="locimg picker"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.mark')) return;
          e.preventDefault();
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine */ }
          const p = pos(e); setStart(p); setDraft({ ...p, w: 0, h: 0 });
        }}
        onPointerMove={(e) => { if (start) setDraft(rectOf(start, pos(e))); }}
        onPointerUp={finish}
        onPointerCancel={() => { setStart(null); setDraft(null); }}
      >
        <img src={src} alt="" draggable={false} />
        {areas.filter((a) => a.rect).map((a) => (
          <button type="button" key={a.key} className={'mark area' + (sel === a.key || target === a.key ? ' active' : '') + side(a.rect!)}
            style={{ left: `${a.rect!.x * 100}%`, top: `${a.rect!.y * 100}%`, width: `${a.rect!.w * 100}%`, height: `${a.rect!.h * 100}%` }}
            onClick={() => setSel(sel === a.key ? null : a.key)}>
            <span>{a.name || num(a.key)}</span>
          </button>
        ))}
        {draft && <div className="mark active" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%` }} />}
      </div>
      <div className="area-side">
      <small className="muted">
        {target
          ? `גוררים על התמונה ריבוע עבור ${num(target)}. ${areas.find((a) => a.key === target)?.name ?? ''}`
          : 'גוררים על התמונה ריבוע סביב כל מדף / מגירה / אזור. כל ריבוע הוא אזור במקום הזה, ואפשר לשים בו חלקים.'}
      </small>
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
