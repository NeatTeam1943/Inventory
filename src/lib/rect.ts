import type { CSSProperties } from 'react';
import type { Rect } from './types';

// Squares on a photo. All sizes are parts of the photo (0 to 1), so they fit it at any size.

export interface Point { x: number; y: number }
export const WHOLE_PHOTO: Rect = { x: 0, y: 0, w: 1, h: 1 };
export const MIN_SIDE = 0.015;

export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export const rectStyle = (r: Rect): CSSProperties =>
  ({ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });

export const rectBetween = (a: Point, b: Point): Rect =>
  ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

export const roundRect = (r: Rect): Rect => ({ x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) });

export const sameRect = (a: Rect | null | undefined, b: Rect | null | undefined) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Divides a square into equal ones, numbered like Hebrew is read: from the right, row after row. */
export function splitRect(frame: Rect, rows: number, cols: number): Rect[] {
  const w = frame.w / cols, h = frame.h / rows;
  return Array.from({ length: rows * cols }, (_, i) =>
    roundRect({ x: frame.x + (cols - 1 - (i % cols)) * w, y: frame.y + Math.floor(i / cols) * h, w, h }));
}

// ---- changing a square that is already drawn, like a picture in PowerPoint (issue 82):
// dragging a corner or a side resizes it, dragging its middle moves it.
export const GRIPS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
export type Grip = (typeof GRIPS)[number] | 'move';

/** The square `was` after its `grip` was dragged between two points. */
export function dragRect(was: Rect, grip: Grip, from: Point, to: Point): Rect {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (grip === 'move') return { ...was, x: clamp(was.x + dx, 0, 1 - was.w), y: clamp(was.y + dy, 0, 1 - was.h) };
  const leastW = Math.min(MIN_SIDE, was.w), leastH = Math.min(MIN_SIDE, was.h);   // one that was drawn smaller, on a zoomed photo, may stay so
  let left = was.x, top = was.y, right = was.x + was.w, bottom = was.y + was.h;
  if (grip.includes('w')) left = clamp(left + dx, 0, right - leastW);
  if (grip.includes('e')) right = clamp(right + dx, left + leastW, 1);
  if (grip.includes('n')) top = clamp(top + dy, 0, bottom - leastH);
  if (grip.includes('s')) bottom = clamp(bottom + dy, top + leastH, 1);
  return { x: left, y: top, w: right - left, h: bottom - top };
}
