import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { MemoryRouter } from 'react-router-dom';
import { Pages } from '../App';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Gate } from '../components/gate/Gate';
import { Tour } from '../components/guide/Tour';
import { Shell } from '../components/shell/Shell';
import type { Chapter } from '../lib/guide';
import { tellSite } from '../lib/practice';
import type { PracticeData } from '../lib/practice/client';
import { SessionProvider } from '../lib/session';
import { useWalk } from './useWalk';

/** The site with made-up data, and the guide over it. The address stays as it is: the "back" of a phone belongs to the real site. */
export function PracticeApp({ chapter, data, can }: { chapter: Chapter; data: PracticeData; can: (perm: string) => boolean }) {
  const { scene, at, isRewinding, next, back } = useWalk(chapter, data);
  const pages = useMemo(() => scene && (
    <ErrorBoundary key={scene.key}>
      <SessionProvider>
        <Gate><MemoryRouter initialEntries={[scene.page]}><Shell><Pages /></Shell></MemoryRouter></Gate>
      </SessionProvider>
    </ErrorBoundary>
  ), [scene]);
  return (
    <>
      {pages}
      {at >= 0 && createPortal(
        <Tour chapter={chapter} at={at} isHidden={isRewinding} can={can} onNext={next} onBack={back}
          onMenu={() => tellSite('menu')} onFinish={() => tellSite('finish')} onClose={() => tellSite('close')} />, document.body)}
    </>
  );
}
