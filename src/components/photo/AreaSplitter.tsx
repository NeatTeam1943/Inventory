import { useState } from 'react';
import { clamp } from '../../lib/rect';

const MOST = 12;

/** Divides the marked frame, or the whole photo, into rows and columns of equal drawers. */
export function AreaSplitter({ hasFrame, onSplit }: { hasFrame: boolean; onSplit: (rows: number, cols: number) => void }) {
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(2);
  return (
    <div className="area-split">
      <strong>חלוקה למגירות, בלי לצייר כל אחת</strong>
      <div className="inline">
        <SizeInput label="שורות" value={rows} onChange={setRows} />
        <SizeInput label="טורים" value={cols} onChange={setCols} />
        <button type="button" onClick={() => onSplit(rows, cols)}>{hasFrame ? 'חלוקת הריבוע' : 'חלוקת התמונה'}</button>
      </div>
      <small className="muted">{hasFrame ? 'הריבוע המסומן יתחלק למגירות שוות.' : 'כל התמונה תתחלק למגירות שוות. אם יש מסגרת מסביב, קודם מציירים ריבוע אחד סביב כל המגירות.'}</small>
    </div>
  );
}

function SizeInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label>{label} <input type="number" min="1" max={MOST} value={value}
      onChange={(e) => onChange(clamp(Math.round(Number(e.target.value)) || 1, 1, MOST))} /></label>
  );
}
