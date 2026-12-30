import type { Act, Target } from './types';

// Finding things on the page as a person does, by what is written on them.

const isShown = (el: Element) => el.getBoundingClientRect().width > 0;
const all = (selector: string, inside: ParentNode = document) => [...inside.querySelectorAll(selector)].filter(isShown);

export function find(target: Target | undefined): Element | undefined {
  if (target === undefined) return undefined;
  if (Array.isArray(target)) { for (const t of target) { const el = find(t); if (el) return el; } return undefined; }
  if (typeof target === 'string') return all(target)[0];
  const el = target();
  return el && isShown(el) ? el : undefined;
}

export const mark = (name: string) => `[data-tour="${name}"]`;
export const tab = (page: string) => `.mainnav a[href="${page}"]`;
/** The first `selector` that has this text in it. */
export const withText = (selector: string, text: string) => () => all(selector).find((el) => el.textContent?.includes(text));
/** `inner` inside the first `selector` that has this text. */
export const inside = (selector: string, text: string, inner: string) => () => {
  const outer = all(selector).find((el) => el.textContent?.includes(text));
  return outer && all(inner, outer)[0];
};
/** A button by its exact words; inside the window that is open, if there is one. */
export const button = (text: string) => () => {
  const open = all('.modal').pop();
  return all('button, a.button', open).find((el) => el.textContent?.trim() === text);
};
/** What is typed into, by the words above it. */
export const field = (label: string) => () => {
  const open = all('.modal').pop();
  const box = all('.field', open).find((el) => el.firstElementChild?.textContent?.startsWith(label));
  return box && all('input, select, textarea', box)[0];
};
export const PRIMARY = () => all('.modal .actions .primary').pop();

/** A line of a checklist, and its box to tick. */
export const line = (name: string) => withText('.checklist li:not(.with-team)', name);
export const tickOf = (name: string) => inside('.checklist li:not(.with-team)', name, 'input[type=checkbox]');
export const teamLine = (name: string) => withText('.checklist li.with-team', name);
export const boxHead = (name: string) => withText('.box-head', name);
export const tickOfBox = (name: string) => inside('.box-head', name, 'input[type=checkbox]');

// ---- what the guide does by itself
const LETTER_MS = 45, PAUSE_MS = 350, LOOK_MS = 30, GIVE_UP_MS = 4000;
export const sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

/** Waits until it is on the page, and can be pressed. */
export async function appear(target: Target | undefined, giveUp = GIVE_UP_MS): Promise<Element | undefined> {
  const end = Date.now() + giveUp;
  for (;;) {
    const el = find(target);
    if (el && !(el as HTMLButtonElement).disabled) return el;
    if (target === undefined || Date.now() > end) return el;
    await sleep(LOOK_MS);
  }
}

/** React follows what a person types through these events, not through `value`. */
function setValue(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

/** Something the guide needs is not on the page: a page changed and its steps didn't. scripts/test-guide.mjs looks for this. */
export const missing = (what: string, target: unknown) => console.warn(`guide: ${what} not found`, String(target));

export async function press(target: Target) {
  const el = await appear(target);
  if (!el) { missing('press', target); return; }
  (el as HTMLElement).click();
  await sleep(2 * LOOK_MS);   // for the page to change
}

const pause = async (isFast: () => boolean) => { if (!isFast()) await sleep(PAUSE_MS); };

export const click = (target: Target): Act => async (isFast) => {
  await pause(isFast);
  await press(target);
};

/** Writes it letter by letter, over what was there. */
export const type = (target: Target, text: string): Act => async (isFast) => {
  const el = await appear(target) as HTMLInputElement | undefined;
  if (!el) { missing('field', target); return; }
  await pause(isFast);
  for (let n = 1; n <= text.length && !isFast(); n++) { setValue(el, text.slice(0, n)); await sleep(LETTER_MS); }
  if (el.value !== text) setValue(el, text);
};

/** Picks an option of a list by its text, or puts a date. */
export const choose = (target: Target, what: string): Act => async (isFast) => {
  const el = await appear(target) as HTMLSelectElement | undefined;
  if (!el) { missing('field', target); return; }
  await pause(isFast);
  setValue(el, el instanceof HTMLSelectElement ? [...el.options].find((o) => o.text.includes(what))?.value ?? '' : what);
};
