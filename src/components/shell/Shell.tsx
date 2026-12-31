import { useRef, type ReactNode } from 'react';
import { practice } from '../../lib/practice';
import { useSwipeOn, useSwipeTabs } from '../../lib/swipeTabs';
import { AskWindow } from '../AskWindow';
import { PageBoundary } from '../ErrorBoundary';
import { InstallBar } from '../Install';
import { Header } from './Header';
import { useTabs } from './useTabs';

/** What is around every page: the header with the menu. On a phone, swiping the page sideways moves between the tabs. */
export function Shell({ children }: { children: ReactNode }) {
  const tabs = useTabs();
  const page = useRef<HTMLElement>(null);
  useSwipeTabs(page, useSwipeOn() ? tabs.map((t) => t.to) : []);
  return (
    <>
      <Header tabs={tabs} />
      <main ref={page}>
        {!practice && <InstallBar />}
        <PageBoundary>{children}</PageBoundary>
      </main>
      <AskWindow />
    </>
  );
}
