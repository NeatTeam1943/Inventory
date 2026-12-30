// What this browser remembers about the guide.
const SEEN = 'teamlay-tour-seen';
const DONE = 'teamlay-guide-done-2';   // the chapters that were finished, since they show whole processes

export const guideSeen = () => !!localStorage.getItem(SEEN);
export const markGuideSeen = () => localStorage.setItem(SEEN, '1');
export const doneChapters = () => (localStorage.getItem(DONE) ?? '').split(',').filter(Boolean);
export function markChapterDone(id: string): string[] {
  const done = [...new Set([...doneChapters(), id])];
  localStorage.setItem(DONE, done.join(','));
  return done;
}
