import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Icon } from './Brand';

// Every window has a small "feedback" button, so a problem inside a window can
// be reported with the window in the screenshot (the header button is behind it).
export const FEEDBACK_EVENT = 'teamlay:feedback';
// Pressing a feedback button must not take the focus: an open list would close before
// the screenshot is taken (issue 72).
export const keepFocus = (e: MouseEvent) => e.preventDefault();

export function Modal({ title, onClose, children, isFeedback, wide }: { title: string; onClose: () => void; children: ReactNode; isFeedback?: boolean; wide?: boolean }) {
  const downOnBg = useRef(false);
  return (
    <div className={isFeedback ? 'modal-bg over' : 'modal-bg'}
      // close only on a click that starts and ends on the dark background, not when a drag
      // (drawing, marking, selecting text) that started inside the window ends outside it
      onPointerDown={(e) => { downOnBg.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (downOnBg.current && e.target === e.currentTarget) onClose(); downOnBg.current = false; }}>
      <div className={wide ? 'modal wide' : 'modal'} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <div className="modal-tools">
            {!isFeedback && (
              <button className="icon-btn" data-no-shot onMouseDown={keepFocus} onClick={() => window.dispatchEvent(new Event(FEEDBACK_EVENT))}
                title="משוב / דיווח על בעיה בחלון הזה" aria-label="משוב"><Icon name="feedback" size={17} /></button>
            )}
            <button className="icon" onClick={onClose} aria-label="סגירה">✕</button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorBox({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return <div className="error">{error}</div>;
}

// Runs an async action, shows its error, disables while running.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); after?.(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return { busy, error, run, setError };
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Badge({ color, children }: { color?: string; children: ReactNode }) {
  return <span className={color ? 'badge tinted' : 'badge'} style={color ? ({ '--c': color } as CSSProperties) : undefined}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

// Secondary page actions: inline on a computer, behind a "⋯ עוד" button on a phone.
export function MoreActions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const items = useRef<HTMLDivElement>(null);
  // The button can be anywhere in its row, so the menu is moved back inside the screen (issue 50).
  useLayoutEffect(() => {
    const el = items.current;
    if (!open || !el) return;
    el.style.translate = '';
    const r = el.getBoundingClientRect();
    const dx = Math.max(8 - r.left, 0) || Math.min(document.documentElement.clientWidth - 8 - r.right, 0);
    if (dx) el.style.translate = `${dx}px 0`;
  }, [open]);
  return (
    <div className={'more' + (open ? ' open' : '')}>
      <button type="button" className="more-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>⋯ עוד</button>
      <div className="more-items" ref={items} onClick={() => setOpen(false)}>{children}</div>
    </div>
  );
}
