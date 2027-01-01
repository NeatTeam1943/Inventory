import { rectStyle } from '../../lib/rect';
import type { Rect } from '../../lib/types';
import { sideClass } from './marks';

/** A highlighted square on a photo: a part's spot, or an area (`place`) that shows its name or its parts (`content`). */
export interface Mark {
  key: string; rect: Rect; label: string; title?: string;
  content?: boolean; active?: boolean; dim?: boolean; place?: boolean; onClick?: () => void;
}

const markClass = (m: Mark) =>
  'mark' + (m.active ? ' active' : '') + (m.dim ? ' dim' : '') + (m.place ? ' place' : '') + (m.content ? ' content' : '') + sideClass(m.rect);

// A location photo with highlighted squares on it. `src` is undefined while it loads (see useLocationImage), and
// `exists` tells a place without a photo from a photo that failed to load. `onEmpty`: a click on the photo outside every square.
// `quiet`: the squares can't be seen, only pressed; the chosen one still shows.
export function LocationImage({ src, exists = false, marks, alt, onEmpty, quiet = false }: {
  src: string | null | undefined; exists?: boolean; marks: Mark[]; alt: string; onEmpty?: () => void; quiet?: boolean;
}) {
  if (src === undefined) return <div className="noimg" role="status">טוען תמונה…</div>;
  if (!src && exists) return <div className="noimg">התמונה לא נטענה. כדאי לרענן את הדף ולנסות שוב.</div>;
  if (!src) return <div className="noimg">אין תמונה למקום הזה</div>;
  return (
    <div className={'locimg' + (quiet ? ' quiet' : '')}>
      <img src={src} alt={alt} onClick={onEmpty} style={onEmpty && { cursor: 'pointer' }} />
      {marks.map((m) => (
        <button key={m.key} className={markClass(m)} style={rectStyle(m.rect)} title={m.title ?? m.label} aria-label={m.title ?? m.label} onClick={m.onClick}>
          {m.label && <span dir={m.content ? 'auto' : undefined}>{m.label}</span>}
        </button>
      ))}
    </div>
  );
}
