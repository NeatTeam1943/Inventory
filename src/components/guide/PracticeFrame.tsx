import { useEffect, useRef, useState } from 'react';
import type { Chapter } from '../../lib/guide';
import { frameName, onNews } from '../../lib/practice';
import { usePageOutOfReach } from './usePageOutOfReach';

const SLOW_MS = 12_000;
const ADDRESS = `${import.meta.env.BASE_URL}?practice`;   // not the address of this page: a browser doesn't open a page inside itself

/** A chapter, in a frame over the whole screen (see lib/practice). */
export function PracticeFrame({ chapter, permissions, onMenu, onFinish, onClose }: {
  chapter: Chapter; permissions: string[]; onMenu: () => void; onFinish: () => void; onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [isReady, setReady] = useState(false);
  const [isSlow, setSlow] = useState(false);
  const latest = useRef({ menu: onMenu, finish: onFinish, close: onClose });
  latest.current = { menu: onMenu, finish: onFinish, close: onClose };
  usePageOutOfReach('.practice');

  useEffect(() => onNews(() => frame.current?.contentWindow, (news) => {
    if (news === 'ready') { setReady(true); frame.current?.focus(); }   // the arrow keys go to the guide
    else latest.current[news]();
  }), []);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="practice">
      <iframe ref={frame} name={frameName({ chapter: chapter.id, permissions })} src={ADDRESS} title={`הדרכה: ${chapter.name}`} />
      {!isReady && (
        <div className="practice-wait" role="status">
          <p>{isSlow ? 'ההדגמה לא נטענת. ייתכן שאין אינטרנט, או שכדאי לרענן את האתר.' : 'מכינים את ההדגמה…'}</p>
          <button onClick={onClose}>סגירה</button>
        </div>
      )}
    </div>
  );
}
