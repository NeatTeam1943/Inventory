// The other half of tag.ts: puts back in the copy of the page what copying lost.

const all = <E extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string) => Array.from(root.querySelectorAll<E>(selector));

export function restoreCopy(root: Node) {
  if (!(root instanceof HTMLElement)) return;
  const body = root.querySelector('body') ?? root;
  for (const el of [root, body]) Object.assign(el.style, { overflow: 'visible', height: 'auto' });   // no scrollbars, nothing clipped
  body.style.transform = 'none';   // the page's own scroll is handled by the crop, only inner scrolling is copied
  restoreInputs(root);
  hidePrivate(root);
  hideScrollbars(body);
  restorePlaces(root, body);
}

function restoreInputs(root: HTMLElement) {
  for (const el of all<HTMLSelectElement>(root, 'select[data-shot-picked]')) {
    Array.from(el.querySelectorAll('option')).forEach((o, i) => o.toggleAttribute('selected', i === Number(el.dataset.shotPicked)));
  }
  for (const el of all<HTMLInputElement>(root, 'input[data-shot-ticked]')) {
    const ticked = el.dataset.shotTicked === '1';
    el.toggleAttribute('checked', ticked);
    el.checked = ticked;
  }
}

// The pictures are public (issues of an open repository): no email addresses in them.
function hidePrivate(root: HTMLElement) {
  for (const el of all(root, '[data-private]')) {
    if (el instanceof HTMLInputElement) { el.value = ''; el.removeAttribute('value'); } else el.textContent = '•••';
  }
}

function hideScrollbars(body: HTMLElement) {   // scrollable windows: no scrollbars in the picture
  const style = document.createElement('style');
  style.textContent = '*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}';
  body.appendChild(style);
}

function restorePlaces(root: HTMLElement, body: HTMLElement) {
  for (const el of all(root, '[data-shot-pin]')) {
    const [x, y, w, h] = el.dataset.shotPin!.split(',');
    Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px',
      right: 'auto', bottom: 'auto', margin: '0', transform: 'none' });
    body.appendChild(el);   // page coordinates, whatever it was inside (the copy keeps its styles inline)
  }
  for (const el of all(root, '[data-shot-shift]')) {
    Object.assign(el.style, { position: 'relative', inset: 'auto', insetBlock: 'auto', translate: `0 ${el.dataset.shotShift}px` });
  }
}
