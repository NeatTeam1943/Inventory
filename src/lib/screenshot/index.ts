import { takeOpenSelect } from '../openSelect';
import { coverVideos } from './cover';
import { restoreCopy } from './restore';
import { tagPage } from './tag';

const MAX_W = 1600;

// Feedback without a picture is better than a button that never answers.
const GIVE_UP_MS = 12_000;
const orGiveUp = <T,>(p: Promise<T>) => {
  let timer: number;
  return Promise.race([p, new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('screenshot timed out')), GIVE_UP_MS); })])
    .finally(() => window.clearTimeout(timer));
};

const pageColor = () => [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor)
  .find((c) => c && c !== 'transparent' && !c.startsWith('rgba(0, 0, 0, 0')) ?? '#ffffff';

/** A picture of what is on the screen now. Fails when the page can't be copied. */
export async function captureScreen(): Promise<HTMLCanvasElement> {
  const drawOpenList = takeOpenSelect();   // before anything moves
  const { domToCanvas } = await import('modern-screenshot');   // only loaded when used
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const backgroundColor = pageColor();
  const uncover = coverVideos();
  const untag = tagPage();
  let page: HTMLCanvasElement;
  try {
    page = await orGiveUp(domToCanvas(document.documentElement, {
      scale,
      // the page can be shorter than the window: capture at least a full window
      width: document.documentElement.clientWidth,
      height: Math.max(document.documentElement.scrollHeight, window.scrollY + window.innerHeight),
      filter: (n) => !(n instanceof HTMLElement && (n.dataset.noShot !== undefined || n instanceof HTMLVideoElement)),
      backgroundColor,
      onCloneNode: restoreCopy,
      features: { restoreScrollPosition: true },   // a window scrolled down is pictured scrolled down (issue 48)
    }));
  } finally { untag(); uncover(); }
  return cropToWindow(page, scale, backgroundColor, drawOpenList);
}

// keep what the person sees (the viewport), not the whole long page
function cropToWindow(page: HTMLCanvasElement, scale: number, color: string, drawOpenList: ReturnType<typeof takeOpenSelect>) {
  const out = document.createElement('canvas');
  const k = Math.min(1, MAX_W / (window.innerWidth * scale));
  out.width = Math.round(window.innerWidth * scale * k);
  out.height = Math.round(window.innerHeight * scale * k);
  const g = out.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(page, window.scrollX * scale, window.scrollY * scale,
    window.innerWidth * scale, window.innerHeight * scale, 0, 0, out.width, out.height);
  if (drawOpenList) {
    g.scale(scale * k, scale * k);
    drawOpenList(g);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  return out;
}
