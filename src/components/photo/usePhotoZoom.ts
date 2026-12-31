import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { clamp, type Point } from '../../lib/rect';

const MOST = 6;

/** `hold`: this point of the photo stays at this place on the screen while the size changes. */
interface View { zoom: number; hold: { photo: Point; at: Point } | null }

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);

/** Zooming into a photo that is also drawn on (issue 142): with the buttons, with Ctrl and the wheel
 *  (a trackpad pinch is the same thing), or with two fingers, which also move the photo.
 *  `box` is the photo; `onPinch`: a second finger came down, so what the first one began is not a drawing.
 *  Give `frame` and `handlers` to the element that scrolls, see PhotoZoom. */
export function usePhotoZoom(box: RefObject<HTMLElement>, onPinch: () => void) {
  const frame = useRef<HTMLDivElement>(null);
  const [{ zoom, hold }, setView] = useState<View>({ zoom: 1, hold: null });
  const fingers = useRef(new Map<number, Point>());
  const pinch = useRef<{ zoom: number; distance: number; photo: Point } | null>(null);

  const photoAt = (at: Point): Point => {
    const b = box.current!.getBoundingClientRect();
    return { x: (at.x - b.left) / b.width, y: (at.y - b.top) / b.height };
  };
  const zoomBy = (factor: number, at?: Point) => {
    const f = frame.current!.getBoundingClientRect();
    const still = at ?? { x: f.left + f.width / 2, y: f.top + f.height / 2 };
    const photo = photoAt(still);
    setView((v) => ({ zoom: clamp(v.zoom * factor, 1, MOST), hold: { photo, at: still } }));
  };

  useLayoutEffect(() => {
    if (!hold) return;
    const b = box.current!.getBoundingClientRect();
    frame.current!.scrollLeft += b.left + hold.photo.x * b.width - hold.at.x;
    frame.current!.scrollTop += b.top + hold.photo.y * b.height - hold.at.y;
  }, [box, zoom, hold]);

  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;   // the wheel alone moves the photo
    e.preventDefault();
    zoomBy(Math.exp(-clamp(e.deltaY, -25, 25) / 100), { x: e.clientX, y: e.clientY });
  };
  const wheel = useRef(onWheel);
  wheel.current = onWheel;
  useEffect(() => {   // not onWheel: React's listener can't stop the browser from zooming the whole page
    const el = frame.current!, listen = (e: WheelEvent) => wheel.current(e);
    el.addEventListener('wheel', listen, { passive: false });
    return () => el.removeEventListener('wheel', listen);
  }, []);

  const two = () => [...fingers.current.values()] as [Point, Point];
  const lift = (e: PointerEvent) => {
    if (!fingers.current.delete(e.pointerId) || !pinch.current) return;
    e.stopPropagation();
    if (fingers.current.size === 0) pinch.current = null;   // the finger that is left doesn't start to draw
  };
  // before the drawing gets them: what two fingers do is not drawn
  const handlers = {
    onPointerDownCapture: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if (e.isPrimary) { fingers.current.clear(); pinch.current = null; }
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size < 2) return;
      e.stopPropagation();
      if (fingers.current.size > 2) return;
      const [a, b] = two();
      onPinch();
      pinch.current = { zoom, distance: distance(a, b), photo: photoAt(middle(a, b)) };
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      if (!fingers.current.has(e.pointerId)) return;
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinch.current) return;
      e.stopPropagation();
      if (fingers.current.size !== 2) return;
      const [a, b] = two(), was = pinch.current;
      setView({ zoom: clamp(was.zoom * distance(a, b) / was.distance, 1, MOST), hold: { photo: was.photo, at: middle(a, b) } });
    },
    onPointerUpCapture: lift,
    onPointerCancelCapture: lift,
  };
  return { frame, handlers, zoom, zoomBy, reset: () => setView({ zoom: 1, hold: null }), isMost: zoom >= MOST };
}
export type PhotoZoomState = ReturnType<typeof usePhotoZoom>;
