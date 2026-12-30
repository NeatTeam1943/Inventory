// Practice: a copy of the site for the guide, in a frame over the real one. It shows the real
// pages with made-up parts, so the guide can press everything. It never reaches the server:
// see lib/supabase.ts. Being a page of its own, it also can't mix with what the person was doing.

const PREFIX = 'teamlay-practice:';

/** What the frame is told, through its name: which chapter to show, and what this person may do. */
export interface PracticeStart { chapter: string; permissions: string[] }
export const frameName = (start: PracticeStart) => PREFIX + JSON.stringify(start);

function readStart(): PracticeStart | null {
  if (window.parent === window || !window.name.startsWith(PREFIX)) return null;
  try { return JSON.parse(window.name.slice(PREFIX.length)) as PracticeStart; } catch { return null; }
}
/** Set when this page is the practice frame. */
export const practice = readStart();

// ---- what the frame tells the site around it
export type News = 'ready' | 'menu' | 'finish' | 'close';
const KEY = 'teamlayPractice';

export const tellSite = (news: News) => window.parent.postMessage({ [KEY]: news }, window.location.origin);

export function onNews(frame: () => Window | null | undefined, listen: (news: News) => void): () => void {
  const take = (e: MessageEvent) => {
    if (e.origin === window.location.origin && e.source === frame() && e.data?.[KEY]) listen(e.data[KEY] as News);
  };
  window.addEventListener('message', take);
  return () => window.removeEventListener('message', take);
}
