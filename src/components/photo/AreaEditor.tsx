import { useState } from 'react';
import { MIN_SIDE, rectStyle, roundRect, sameRect, splitRect, WHOLE_PHOTO } from '../../lib/rect';
import type { Rect } from '../../lib/types';
import { DeleteKeyHint } from './DeleteKeyHint';
import { areaName, type Area } from './areas';
import { AreaSplitter } from './AreaSplitter';
import { AreaTable } from './AreaTable';
import { Grips, sideClass } from './marks';
import { PhotoZoom } from './PhotoZoom';
import { usePhotoDrag } from './usePhotoDrag';
import { usePhotoZoom } from './usePhotoZoom';

// Several named areas on one photo (the places inside a place). Drag on the
// photo to add an area; every area stays drawn and numbered. Tap an area or
// its row to select it: then it can be resized and moved on the photo. Tapping
// an empty spot lets go of it.
export function AreaEditor({ src, areas, onChange }: { src: string; areas: Area[]; onChange: (a: Area[]) => void }) {
  const [selected, setSelected] = useState<string | null>(null);   // highlighted, can be resized and moved
  const [target, setTarget] = useState<string | null>(null);       // the next box goes to this area
  const patch = (key: string, change: Partial<Area>) => onChange(areas.map((a) => (a.key === key ? { ...a, ...change } : a)));
  const selectedArea = areas.find((a) => a.key === selected);
  const targetArea = areas.find((a) => a.key === target);
  // a saved area may hold parts, so only its square is taken off
  const takeOff = (a: Area) => {
    if (a.id) patch(a.key, { rect: null });
    else onChange(areas.filter((x) => x !== a));
  };
  const isLit = (a: Area) => selected === a.key || target === a.key;

  const place = (drawn: Rect) => {
    const least = MIN_SIDE / view.zoom;   // on the screen it is always the same size
    if (drawn.w < least || drawn.h < least) { setSelected(null); return; }   // a tap, not a box
    const rect = roundRect(drawn);
    if (targetArea) {
      patch(targetArea.key, { rect });
      setSelected(targetArea.key);
    } else {
      const key = 'new-' + Date.now();
      onChange([...areas, { key, rect, name: areaName(areas.length + 1) }]);
      setSelected(key);
    }
    setTarget(null);
  };
  const { box, handlers, draft, changing, cancel } = usePhotoDrag({
    selected: selectedArea?.rect ? { key: selectedArea.key, rect: selectedArea.rect } : null,
    keepFocus: true,
    onDraw: place,
    onDelete: () => { if (selectedArea && !target) { takeOff(selectedArea); setSelected(null); } },
    onChange: ({ key, rect }, before) => { if (!sameRect(rect, roundRect(before))) patch(key, { rect }); },
  });
  const view = usePhotoZoom(box, cancel);

  // Many equal drawers without drawing each one (issue 83): the frame is the square that was
  // just drawn around them, or the whole photo. A saved area is never replaced, it may hold parts.
  const frame = selectedArea && !selectedArea.id && selectedArea.rect ? selectedArea : undefined;
  const split = (rows: number, cols: number) => {
    const kept = areas.filter((a) => a !== frame);
    const stamp = Date.now();
    onChange([...kept, ...splitRect(frame?.rect ?? WHOLE_PHOTO, rows, cols).map((rect, i) => (
      { key: `new-${stamp}-${i}`, name: areaName(kept.length + i + 1), rect }))]);
    setSelected(null); setTarget(null);
  };

  return (
    <div className="area-editor">
      <PhotoZoom src={src} view={view}>
        <div ref={box} className="locimg picker" {...handlers}>
          <img src={src} alt="" draggable={false} />
          {areas.map((a, i) => {
            if (!a.rect) return null;
            const rect = changing?.key === a.key ? changing.rect : a.rect;
            const free = selected === a.key && !target;   // can be resized and moved now
            return (
              // while an area is being marked again, the others don't get in the way of drawing
              <button type="button" key={a.key} className={'mark area' + (isLit(a) ? ' active' : '') + (target ? ' still' : '') + sideClass(rect)}
                style={rectStyle(rect)} data-grip={free ? 'move' : undefined} onClick={() => setSelected(a.key)}>
                <span>{a.name || i + 1}</span>
                {free && <Grips />}
              </button>
            );
          })}
          {draft && <div className="mark active" style={rectStyle(draft)} />}
        </div>
      </PhotoZoom>
      <div className="area-side">
        <small className="muted">
          {target
            ? `גוררים על התמונה ריבוע עבור ${areas.findIndex((a) => a.key === target) + 1}. ${targetArea?.name ?? ''}`
            : selectedArea?.rect
            ? 'גוררים פינה או צד של האזור המסומן כדי לשנות גודל, ואת האמצע כדי להזיז. לחיצה על מקום ריק בתמונה מבטלת את הבחירה. '
            : 'גוררים על התמונה ריבוע סביב כל מדף / מגירה / אזור. כל ריבוע הוא אזור במקום הזה, ואפשר לשים בו חלקים.'}
          {!target && selectedArea?.rect && <DeleteKeyHint />}
        </small>
        <AreaSplitter hasFrame={!!frame} onSplit={split} />
        {areas.length > 0 && (
          <AreaTable areas={areas} isLit={isLit} target={target} onSelect={setSelected} onTarget={setTarget}
            onPatch={patch} onTakeOff={takeOff} />
        )}
      </div>
    </div>
  );
}
