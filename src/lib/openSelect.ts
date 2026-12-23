// The browser draws the open list of a <select> itself, outside the page: a page
// screenshot can't include it, and it closes as soon as something else is pressed.
// So the last list that was opened is remembered, and drawn into the feedback
// screenshot as it was (issue 72).

let opened: HTMLSelectElement | null = null;
let watch: number | undefined;

const isOpen = (el: Element) => { try { return el.matches(':open'); } catch { return false; } };   // newer browsers only

function setOpened(el: HTMLSelectElement | null) {
  window.clearInterval(watch);
  opened = el;
  if (!el) return;
  // Where the browser tells, a list that was closed is forgotten after a few seconds. The
  // delay is needed: the first press outside may only close it, the next one is the button.
  let seen = 0;
  watch = window.setInterval(() => {
    if (isOpen(el)) seen = Date.now();
    else if (seen && Date.now() - seen > 3000) setOpened(null);
  }, 250);
}

const selectAt = (e: Event) => (e.target instanceof Element ? e.target.closest('select') : null);
const onFeedback = (e: Event) => e.target instanceof Element && !!e.target.closest('[data-no-shot]');

// mousedown also comes after a tap, but not when a finger only scrolls past
function onPress(e: Event) {
  const el = selectAt(e);
  if (el) setOpened(el.disabled ? null : el);
  else if (!onFeedback(e)) setOpened(null);
}
function onKey(e: KeyboardEvent) {
  const el = selectAt(e);
  if (el && !el.disabled && (e.key === ' ' || e.key === 'Enter' || e.key === 'F4' || (e.altKey && e.key.startsWith('Arrow')))) {
    setOpened(opened === el ? null : el);
  } else if (e.key === 'Escape' || (e.key === 'Tab' && !el)) setOpened(null);
}
const forget = () => setOpened(null);   // picked something, or moved on

export function watchSelects(): () => void {
  const events: [string, (e: never) => void][] = [['mousedown', onPress], ['keydown', onKey], ['change', forget], ['wheel', forget], ['touchmove', forget]];
  for (const [name, fn] of events) document.addEventListener(name, fn as EventListener, { capture: true, passive: true });
  return () => { for (const [name, fn] of events) document.removeEventListener(name, fn as EventListener, { capture: true }); };
}

/** Takes the list that was open (once). Returns a function that draws it, in on-screen coordinates. */
export function takeOpenSelect(): ((g: CanvasRenderingContext2D) => void) | null {
  const el = opened;
  setOpened(null);
  if (!el?.isConnected) return null;
  const box = el.getBoundingClientRect();
  if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return null;

  const rows: { text: string; group?: boolean; indent?: boolean; off?: boolean; on?: boolean }[] = [];
  for (const child of Array.from(el.children)) {
    const inGroup = child instanceof HTMLOptGroupElement;
    if (inGroup) rows.push({ text: child.label, group: true });
    for (const o of inGroup ? Array.from(child.children) : [child]) {
      if (o instanceof HTMLOptionElement && !o.hidden) rows.push({ text: o.label, indent: inGroup, off: o.disabled, on: o.selected });
    }
  }
  if (!rows.length) return null;

  const css = getComputedStyle(el);
  const size = parseFloat(css.fontSize) || 14;
  const font = (bold?: boolean) => `${bold ? 700 : 400} ${size}px ${css.fontFamily}`;
  const { color, direction } = css;
  const paper = css.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#ffffff' : css.backgroundColor;

  return (g) => {
    const line = Math.round(size * 1.6), pad = 10, gap = 4;
    const rtl = direction === 'rtl';
    const W = window.innerWidth, H = window.innerHeight;
    const text = Math.max(...rows.map((r) => { g.font = font(r.group); return g.measureText(r.text).width + (r.indent ? pad : 0); }));
    const w = Math.min(Math.max(box.width, text + 2 * pad), W - 2 * gap);
    const below = H - box.bottom - gap, above = box.top - gap;
    const down = below >= Math.min(rows.length * line, above);
    const fit = Math.max(1, Math.min(rows.length, Math.floor((down ? below : above) / line)));
    const h = fit * line;
    const x = Math.min(Math.max(rtl ? box.right - w : box.left, gap), W - w - gap);
    const y = down ? box.bottom : box.top - h;
    // a long list is shown around the chosen option, like the browser does
    const chosen = rows.findIndex((r) => r.on);
    const first = Math.min(Math.max(0, chosen - Math.floor(fit / 2)), rows.length - fit);

    g.save();
    g.beginPath(); g.rect(x, y, w, h);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 12;
    g.fillStyle = paper; g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = color; g.lineWidth = 1; g.stroke();
    g.clip();
    g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'start'; g.textBaseline = 'middle';
    rows.slice(first, first + fit).forEach((r, i) => {
      const top = y + i * line;
      if (r.on) { g.fillStyle = '#1a73e8'; g.fillRect(x, top, w, line); }
      g.fillStyle = r.on ? '#ffffff' : color;
      g.globalAlpha = r.off ? 0.5 : 1;
      g.font = font(r.group);
      const inset = pad + (r.indent ? pad : 0);
      g.fillText(r.text, rtl ? x + w - inset : x + inset, top + line / 2);
      g.globalAlpha = 1;
    });
    g.restore();
  };
}
