import { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { chapters, type Chapter } from '../../lib/guide';
import { doneChapters, guideSeen, markChapterDone } from '../../lib/guide/progress';
import { useSession } from '../../lib/session';
import { useKeys } from '../../lib/useKeys';
import { ChapterList } from './ChapterList';
import { PracticeFrame } from './PracticeFrame';

/** The list of chapters, or the chapter that was picked from it. */
export function Guide({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation();
  const { can, me } = useSession();
  const all = useMemo(() => chapters(can), [can]);
  const [isNew] = useState(() => !guideSeen());
  const [done, setDone] = useState(doneChapters);
  const [running, setRunning] = useState<Chapter | null>(null);
  const finish = (id: string) => { setDone(markChapterDone(id)); setRunning(null); };
  useKeys(useCallback((key: string) => { if (key === 'Escape') onClose(); }, [onClose]));

  if (running) return <PracticeFrame chapter={running} permissions={me?.permissions ?? []} onMenu={() => setRunning(null)} onFinish={() => finish(running.id)} onClose={onClose} />;
  return <ChapterList chapters={all} done={done} isNew={isNew} page={pathname} onPick={setRunning} onClose={onClose} />;
}
