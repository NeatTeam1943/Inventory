import { useCallback, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { chapters, type Chapter } from '../../lib/guide';
import { doneChapters, guideSeen, markChapterDone } from '../../lib/guide/progress';
import { useSession } from '../../lib/session';
import { useKeys } from '../../lib/useKeys';
import { useLoad } from '../../lib/useLoad';
import { ChapterList } from './ChapterList';
import { Tour } from './Tour';

/** The chapters of this person, with examples from what is in the system now. */
function useChapters() {
  const { can, itemTypes, locations } = useSession();
  // for the examples; without them (no network) the guide has fewer steps
  const items = useLoad(() => api.summary(), [], 'summary');
  const lists = useLoad(() => api.packingLists(), [], 'packing-lists');
  const ready = !!(items.data || items.error) && !!(lists.data || lists.error);
  const all = useMemo(() => chapters({ can, itemTypes, locations, items: items.data ?? [], lists: lists.data ?? [] }),
    [can, itemTypes, locations, items.data, lists.data]);
  return { all, ready };
}

/** The list of chapters, or the chapter that was picked from it. */
export function Guide({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const cameFrom = useRef(pathname + search);
  const { all, ready } = useChapters();
  const [isNew] = useState(() => !guideSeen());
  const [done, setDone] = useState(doneChapters);
  const [running, setRunning] = useState<Chapter | null>(null);

  const back = useCallback(() => nav(cameFrom.current, { replace: true }), [nav]);
  const leave = useCallback(() => { back(); onClose(); }, [back, onClose]);
  const toList = () => { setRunning(null); back(); };
  const finish = (id: string) => { setDone(markChapterDone(id)); toList(); };

  const closeOnEscape = useCallback((key: string) => { if (key === 'Escape') onClose(); }, [onClose]);
  useKeys(running ? null : closeOnEscape);   // a running chapter has its own keys

  if (running) return <Tour chapter={running} onMenu={toList} onFinish={() => finish(running.id)} onClose={leave} />;
  return <ChapterList chapters={all} done={done} ready={ready} isNew={isNew} page={cameFrom.current} onPick={setRunning} onClose={onClose} />;
}
