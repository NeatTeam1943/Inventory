// What a copy of the page loses is written on the elements before copying, as data-shot-* marks
// that travel with them, and is put back in the copy (see restore.ts).

const all = <E extends HTMLElement = HTMLElement>(selector: string) => Array.from(document.body.querySelectorAll<E>(selector));

// Fixed and sticky things (the header, the phone tab bar, an open window) are
// drawn where the person sees them: the copy of the page is not scrolled, so
// they are pinned to their on-screen place in it.
function tagPinned(el: HTMLElement) {
  const { position } = getComputedStyle(el);
  if (position === 'fixed') {
    const r = el.getBoundingClientRect();
    el.dataset.shotPin = [r.left + window.scrollX, r.top + window.scrollY, r.width, r.height].map(Math.round).join(',');
  } else if (position === 'sticky') {
    const shift = stuckBy(el);
    if (shift) el.dataset.shotShift = String(shift);
  }
}

// sticky keeps its place in the page: how far it is stuck from there
function stuckBy(el: HTMLElement): number {
  const shown = el.getBoundingClientRect().top;
  const { position, inset } = el.style;
  Object.assign(el.style, { position: 'relative', inset: 'auto' });
  const natural = el.getBoundingClientRect().top;
  Object.assign(el.style, { position, inset });
  return Math.round(shown - natural);
}

/** Marks the page for the copy. Returns what takes the marks off. */
export function tagPage(): () => void {
  const everything = all('*');
  everything.forEach(tagPinned);
  // the copy shows a list's first option unless the chosen one is marked (issue 47)
  for (const el of all<HTMLSelectElement>('select')) el.dataset.shotPicked = String(el.selectedIndex);
  // the same for tick boxes, which are copied as they were when the page opened (issue 119)
  for (const el of all<HTMLInputElement>('input[type=checkbox]')) el.dataset.shotTicked = el.checked ? '1' : '0';
  return () => everything.forEach(({ dataset }) => {
    delete dataset.shotPin; delete dataset.shotShift; delete dataset.shotPicked; delete dataset.shotTicked;
  });
}
