import { useEffect, useRef, useState } from 'react';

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
  return (
    <div className="multi" ref={box}>
      <button type="button" ref={button} className="multi-toggle" aria-expanded={open} aria-label={`${label}: ${picked.map((o) => o.name).join(', ') || all}`} onClick={() => setOpen(!open)}>
        <span>{picked.length ? picked.map((o) => o.name).join(', ') : all}</span>
      </button>
      {open && (
        <div className="multi-list" role="group" aria-label={label}>
          {options.map((o) => (
            <label key={o.id} className="check">
              <input type="checkbox" checked={value.includes(o.id)}
                onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} /> {o.name}
            </label>
          ))}
          {picked.length > 0 && <button type="button" className="link" onClick={() => onChange([])}>ניקוי</button>}
        </div>
      )}
    </div>
  );
}
