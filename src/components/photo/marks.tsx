import type { PointerEvent } from 'react';
import { GRIPS, type Grip } from '../../lib/rect';
import type { Rect } from '../../lib/types';

/** An area on the left half of the photo opens its full name to the right, so the name stays on the photo. */
export const sideClass = (r: Rect) => (r.x + r.w / 2 < 0.5 ? ' on-left' : '');

/** The handles on the corners and sides of a square that can be resized. */
export const Grips = () => <i className="grips" aria-hidden="true">{GRIPS.map((g) => <i key={g} className={'grip ' + g} data-grip={g} />)}</i>;

/** The handle under the pointer; the middle of the square is one too. */
export const gripAt = (e: PointerEvent) =>
  ((e.target as HTMLElement).closest<HTMLElement>('[data-grip]')?.dataset.grip as Grip | undefined) ?? null;

export const isOnMark = (e: PointerEvent) => !!(e.target as HTMLElement).closest('.mark');
