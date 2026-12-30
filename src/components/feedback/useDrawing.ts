import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { clamp, type Point } from '../../lib/rect';

type Line = Point[];
const DOT = 0.1;       // a line needs some length to be seen
const TINY_MOVE = 2;   // px that are not worth a new point

function setPen(g: CanvasRenderingContext2D, pictureWidth: number) {
  Object.assign(g, { strokeStyle: '#e53935', lineWidth: Math.max(4, pictureWidth / 220), lineCap: 'round', lineJoin: 'round' });
}

function drawLine(g: CanvasRenderingContext2D, line: Line) {
  g.beginPath();
  line.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (line.length === 1) g.lineTo(line[0].x + DOT, line[0].y);
  g.stroke();
}

/** Where the pointer is on the picture, kept inside it when the mouse goes past its edge. */
function pointOn(e: PointerEvent<HTMLCanvasElement>): Point {
  const c = e.currentTarget;
  const b = c.getBoundingClientRect();
  return {
    x: clamp((e.clientX - b.left) * (c.width / b.width), 0, c.width),
    y: clamp((e.clientY - b.top) * (c.height / b.height), 0, c.height),
  };
}

/**
 * Drawing red lines on a picture.
 *
 * The whole picture is painted again only when a line ends, on undo or clear. While drawing,
 * only the new bit of line is drawn, so a fast mouse (hundreds of moves a second) doesn't
 * redraw everything each time, which froze the page and made it go white (issue 16).
 */
export function useDrawing(picture: HTMLCanvasElement | null, visible: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const current = useRef<Line | null>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !picture) return;
    if (c.width !== picture.width || c.height !== picture.height) { c.width = picture.width; c.height = picture.height; }
    const g = c.getContext('2d')!;
    g.drawImage(picture, 0, 0);
    setPen(g, picture.width);
    for (const line of lines) drawLine(g, line);
  }, [picture, lines, visible]);   // visible: the canvas is new when the picture is turned back on

  const drawBit = (line: Line) => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    setPen(g, picture?.width ?? 800);
    drawLine(g, line);
  };
  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported: fine */ }
    current.current = [pointOn(e)];
    drawBit(current.current);
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const line = current.current;
    if (!line) return;
    const p = pointOn(e);
    const last = line[line.length - 1];
    if (Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < TINY_MOVE) return;
    line.push(p);
    drawBit([last, p]);
  };
  const endLine = () => {
    const line = current.current;
    current.current = null;
    if (line) setLines((all) => [...all, line]);
  };

  return {
    canvasProps: { ref: canvas, onPointerDown, onPointerMove, onPointerUp: endLine, onPointerCancel: endLine },
    hasLines: lines.length > 0,
    undo: () => setLines((all) => all.slice(0, -1)),
    clear: () => setLines([]),
    /** the picture with the lines on it */
    picture: () => canvas.current?.toDataURL('image/jpeg', 0.82) ?? null,
  };
}
