import type { ReactNode } from 'react';
import { rectStyle, roundRect } from '../../lib/rect';
import type { Rect } from '../../lib/types';
import { DeleteKeyHint } from './DeleteKeyHint';
import { Grips } from './marks';
import { usePhotoDrag } from './usePhotoDrag';

const SMALLEST = 0.01;   // anything smaller is a tap

// Draw one rectangle on the photo (desktop: drag; touch works too). `others`: squares that a tap picks.
export function RectPicker({ src, value, onChange, hint = 'גוררים על התמונה כדי לסמן איפה החלק נמצא.', others }: {
  src: string; value: Rect | null; onChange: (r: Rect | null) => void; hint?: string; others?: ReactNode;
}) {
  const { box, handlers, draft, changing } = usePhotoDrag({
    selected: value && { key: 'value', rect: value },
    onDraw: (rect) => { if (rect.w > SMALLEST && rect.h > SMALLEST) onChange(roundRect(rect)); },
    onDelete: () => onChange(null),
    onChange: ({ rect }) => onChange(rect),
  });
  const shown = draft ?? changing?.rect ?? value;
  return (
    <div>
      <div ref={box} className="locimg picker" {...handlers}>
        <img src={src} alt="" draggable={false} />
        {others}
        {shown && (
          <div className="mark active" data-grip={draft ? undefined : 'move'} style={rectStyle(shown)}>
            {!draft && <Grips />}
          </div>
        )}
      </div>
      <small>{value ? 'גוררים פינה או צד כדי לשנות גודל, ואת האמצע כדי להזיז.' : hint} {value && <button type="button" className="link" onClick={() => onChange(null)}>ניקוי הסימון</button>} {value && <DeleteKeyHint />}</small>
    </div>
  );
}
