import type { Root } from 'react-dom/client';
import { chapters } from '../lib/guide';
import { tellSite, type PracticeStart } from '../lib/practice';
import { PracticeData, practiceClient } from '../lib/practice/client';
import { makeWorld } from '../lib/practice/world';
import { connectPractice } from '../lib/supabase';
import { PracticeApp } from './PracticeApp';

/** Draws one chapter of the guide in the practice frame. */
export function startPractice(root: Root, start: PracticeStart) {
  const can = (perm: string) => start.permissions.includes(perm);
  const chapter = chapters(can).find((c) => c.id === start.chapter);
  if (!chapter) { tellSite('close'); return; }

  // nothing that is pressed here stays in this browser, and nothing stops the guide to ask
  Storage.prototype.setItem = () => {};
  Storage.prototype.removeItem = () => {};
  window.confirm = () => true;
  window.print = () => {};

  const data = new PracticeData(makeWorld([...new Set([...start.permissions, ...(chapter.allows ?? [])])]));
  chapter.prepare?.(data.call);
  connectPractice(practiceClient(data));
  root.render(<PracticeApp chapter={chapter} data={data} can={can} />);
  tellSite('ready');
}
