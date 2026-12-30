import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const EDGE = 8;   // px that stay free between the menu and the side of the screen

// Secondary page actions: inline on a computer, behind a "⋯ עוד" button on a phone.
export function MoreActions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const items = useRef<HTMLDivElement>(null);
  // The button can be anywhere in its row, so the menu is moved back inside the screen (issue 50).
  useLayoutEffect(() => {
    const el = items.current;
    if (!open || !el) return;
    el.style.translate = '';
    const box = el.getBoundingClientRect();
    const dx = Math.max(EDGE - box.left, 0) || Math.min(document.documentElement.clientWidth - EDGE - box.right, 0);
    if (dx) el.style.translate = `${dx}px 0`;
  }, [open]);
  return (
    <div className={'more' + (open ? ' open' : '')}>
      <button type="button" className="more-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>⋯ עוד</button>
      <div className="more-items" ref={items} onClick={() => setOpen(false)}>{children}</div>
    </div>
  );
}
