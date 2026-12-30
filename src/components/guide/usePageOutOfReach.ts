import { useEffect } from 'react';

/** While the guide is open, what is behind it can't be reached with the keyboard either. Windows open beside the page, so they are watched for. */
export function usePageOutOfReach(own: string) {
  useEffect(() => {
    const block = () => { for (const el of document.body.children) if (el instanceof HTMLElement && !el.matches(own) && !el.inert) { el.inert = true; blocked.add(el); } };
    const blocked = new Set<HTMLElement>();
    block();
    const watch = new MutationObserver(block);
    watch.observe(document.body, { childList: true });
    return () => { watch.disconnect(); blocked.forEach((el) => { el.inert = false; }); };
  }, [own]);
}
