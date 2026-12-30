import { useEffect, useRef, useState } from 'react';
import { Check } from './ui';

// A filter that takes several values: looks like the selects beside it and opens a list
// of checkboxes (issue 70). Nothing marked = no filter.
export function MultiSelect({ label, all, options, value, onChange }: {
  label: string; all: string; options: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const at = e.target as Element;
      // the feedback button takes a picture of the open list first (issue 72)
      if (!box.current?.contains(at) && !at.closest?.('[data-no-shot]')) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const picked = options.filter((o) => value.includes(o.id));
  const names = picked.map((o) => o.name).join(', ') || all;
  return (
    <div className="multi" ref={box}>
      <button type="button" ref={button} className="multi-toggle" aria-expanded={open} aria-label={`${label}: ${names}`} onClick={() => setOpen(!open)}>
        <span>{names}</span>
      </button>
      {open && (
        <div className="multi-list" role="group" aria-label={label}>
          {options.map((o) => (
            <Check key={o.id} checked={value.includes(o.id)}
              onChange={(on) => onChange(on ? [...value, o.id] : value.filter((v) => v !== o.id))}>{o.name}</Check>
          ))}
          {picked.length > 0 && <button type="button" className="link" onClick={() => onChange([])}>ניקוי</button>}
        </div>
      )}
    </div>
  );
}
