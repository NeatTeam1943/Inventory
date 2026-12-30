import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { PickedId } from '../lib/forms';
import { fmtQty } from '../lib/format';
import { ErrorBox } from './ui';

interface PickItem { id: number; name: string; sku: string | null; active: boolean; available?: number }

const matches = (i: PickItem, q: string) => {
  const text = `${i.name} ${i.sku ?? ''}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => text.includes(w));
};

// Pick a part by typing: the matching parts are listed right under the field (issue 30).
// The list is part of the window's flow (not floating), so a scrolling window never cuts it.
export function ItemPicker({ label, items, error, value, onChange, onCreate }: {
  label: string; items: PickItem[] | undefined; error?: string | null;
  value: PickedId; onChange: (id: PickedId) => void;
  onCreate?: (name: string) => void;   // offers to make a new part, named by what was typed (issue 130)
}) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);   // null = not typing, show the picked part
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const picked = items?.find((i) => i.id === value);
  const typed = (text ?? '').trim();
  const list = (items ?? []).filter((i) => i.active && matches(i, typed));

  useEffect(() => { listRef.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at]);

  const pick = (i: PickItem) => { onChange(i.id); setText(null); setOpen(false); setAt(-1); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (list.length) setAt(e.key === 'ArrowDown' ? (at + 1) % list.length : (at <= 0 ? list.length : at) - 1);
    } else if (e.key === 'Enter' && open && list.length) {
      // Enter takes the marked part, or the only one left
      const i = list[at] ?? (list.length === 1 ? list[0] : undefined);
      if (i) { e.preventDefault(); pick(i); }
    } else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="search" role="combobox" autoComplete="off" aria-autocomplete="list"
        aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open && list[at] ? `${id}-${list[at].id}` : undefined}
        placeholder="כתבו שם של חלק…" value={text ?? picked?.name ?? ''}
        onFocus={(e) => { setOpen(true); e.target.select(); }}
        onClick={() => setOpen(true)}
        // with nothing picked yet the list stays, so closing the phone's keyboard doesn't hide it
        onBlur={() => { if (value !== '') setOpen(false); }}
        onChange={(e) => { setText(e.target.value); setOpen(true); setAt(-1); if (value !== '') onChange(''); }}
        onKeyDown={onKey} />
      {open && items && (
        <ul id={`${id}-list`} ref={listRef} className="pick-list" role="listbox" aria-label={label}
          onMouseDown={(e) => e.preventDefault() /* keep the focus in the field */}>
          {list.map((i, n) => (
            <li key={i.id} id={`${id}-${i.id}`} role="option" aria-selected={i.id === value}
              className={n === at ? 'at' : undefined} onClick={() => pick(i)}>
              <span>{i.name}{i.sku && <small dir="ltr">{i.sku}</small>}</span>
              {i.available != null && <small>זמין {fmtQty(i.available)}</small>}
            </li>
          ))}
        </ul>
      )}
      {open && !error && list.length === 0 && <small>{items ? 'לא נמצא חלק כזה.' : 'טוען…'}</small>}
      {onCreate && value === '' && (
        <button type="button" className="pick-new" onClick={() => onCreate(typed)}>
          {typed ? <span>+ יצירת חלק חדש: <bdi>{typed}</bdi></span> : '+ החלק לא ברשימה? יצירת חלק חדש'}
        </button>
      )}
      <ErrorBox error={error} />
    </div>
  );
}
