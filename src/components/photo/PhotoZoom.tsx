import { useState, type ReactNode } from 'react';
import type { PhotoZoomState } from './usePhotoZoom';

const STEP = 1.5;

/** A frame as big as the photo `src`, with buttons under it; the photo in it (`children`) can be zoomed. */
export function PhotoZoom({ src, view: { frame, handlers, zoom, zoomBy, reset, isMost }, children }: {
  src: string; view: PhotoZoomState; children: ReactNode;
}) {
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  return (
    <div className="photo-zoom">
      <div className="locimg">
        <img src={src} alt="" className="zoom-size" />
        <div ref={frame} className={'zoom-frame' + (zoom > 1 ? ' on' : '')} {...handlers}>
          <div className="zoom-photo" style={{ width: `calc(${zoom * 100}% + 2 * var(--rim))` }}>{children}</div>
        </div>
      </div>
      <div className="zoom-bar" role="group" aria-label="גודל התמונה">
        <button type="button" onClick={() => zoomBy(STEP)} disabled={isMost} aria-label="הגדלת התמונה" title="הגדלה">+</button>
        <button type="button" onClick={() => zoomBy(1 / STEP)} disabled={zoom === 1} aria-label="הקטנת התמונה" title="הקטנה">−</button>
        {zoom > 1 && <button type="button" className="link" onClick={reset}>כל התמונה</button>}
        <small className="muted">
          {zoom > 1
            ? touch ? 'מזיזים בשתי אצבעות' : 'מזיזים עם הגלגלת או פסי הגלילה'
            : touch ? 'אפשר להגדיל גם בשתי אצבעות' : 'אפשר להגדיל גם עם Ctrl וגלגלת העכבר'}
        </small>
      </div>
    </div>
  );
}
