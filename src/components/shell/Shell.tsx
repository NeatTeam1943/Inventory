import { useRef, type ReactNode } from 'react';
import { useSwipeOn, useSwipeTabs } from '../../lib/swipeTabs';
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
        <InstallBar />
        <PageBoundary>{children}</PageBoundary>
      </main>
    </>
  );
}
