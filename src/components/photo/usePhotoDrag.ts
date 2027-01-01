import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp, dragRect, rectBetween, roundRect, type Grip, type Point } from '../../lib/rect';
import type { Rect } from '../../lib/types';
import { gripAt, isOnMark } from './marks';

/** A square that is on the photo now, and which one it is. */
export interface Square { key: string; rect: Rect }
interface Change extends Square { grip: Grip; from: Point; was: Rect }

/** Drawing a new square on a photo by dragging, and resizing or moving the one that is selected.
 *  Give `box` and `handlers` to the element around the photo. */
export function usePhotoDrag({ selected, keepFocus = false, onDraw, onDelete, onChange }: {
  selected: Square | null;               // the one that can be changed
  keepFocus?: boolean;                   // a field beside the photo stays in use while drawing
  onDraw: (rect: Rect) => void;          // as it was drawn, also when it is only a tap
  onDelete?: () => void;                 // Backspace or Delete, after a click on the photo (issue 161)
  onChange: (after: Square, before: Rect) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [change, setChange] = useState<Change | null>(null);

  const pointAt = (e: PointerEvent): Point => {
    const b = box.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - b.left) / b.width, 0, 1), y: clamp((e.clientY - b.top) / b.height, 0, 1) };
  };
  const changed = (c: Change, e: PointerEvent) => dragRect(c.was, c.grip, c.from, pointAt(e));
  const stopDrawing = () => { setStart(null); setDraft(null); };
  const cancel = () => { stopDrawing(); setChange(null); };

  const handlers = {
    tabIndex: -1,   // can get the keys, but Tab doesn't stop here
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key !== 'Backspace' && e.key !== 'Delete') || !selected || start || change) return;
      e.preventDefault();
      onDelete?.();
    },
    onPointerDown: (e: PointerEvent) => {
      const grip = gripAt(e);
      if (!grip && isOnMark(e)) return;   // a tap on another square picks it
      if (keepFocus) e.preventDefault();
      if (e.pointerType !== 'touch') box.current!.focus({ preventScroll: true });   // the keys are for the photo now, not for a field
      const from = pointAt(e);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported: fine */ }
      if (grip && selected) { setChange({ ...selected, grip, from, was: selected.rect }); return; }
      setStart(from); setDraft({ ...from, w: 0, h: 0 });
    },
    onPointerMove: (e: PointerEvent) => {
      if (change) setChange({ ...change, rect: changed(change, e) });
      else if (start) setDraft(rectBetween(start, pointAt(e)));
    },
    onPointerUp: (e: PointerEvent) => {
      if (change) {
        setChange(null);
        onChange({ key: change.key, rect: roundRect(changed(change, e)) }, change.was);
      } else if (start) {
        stopDrawing();
        onDraw(rectBetween(start, pointAt(e)));
      }
    },
    onPointerCancel: cancel,
  };
  /** The square being drawn, and the one being resized or moved, while the finger is down. */
  return { box, handlers, draft, changing: change as Square | null, cancel };
}
