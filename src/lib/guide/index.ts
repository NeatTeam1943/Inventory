import { build } from './chapters/build';
import { find } from './chapters/find';
import { keep } from './chapters/keep';
import { manage } from './chapters/manage';
import { event, home, pack } from './chapters/packing';
import { site } from './chapters/site';
import { take } from './chapters/take';
import { welcome } from './chapters/welcome';
import type { Chapter } from './types';

export type { Chapter, Step } from './types';

type Can = (perm: string) => boolean;
const ALL: ((can: Can) => Chapter)[] = [welcome, find, take, keep, pack, event, home, build, manage, site];

/** The chapters of the guide that fit what this person may do. */
export const chapters = (can: Can): Chapter[] => ALL.map((write) => write(can)).filter((c) => !c.isFor || c.isFor(can));

/** The chapter about the page someone is on, to offer it when they ask for help there. */
export function chapterOf(path: string): string {
  if (/^\/(item\/new|item\/\d+\/edit|labels|locations)/.test(path)) return 'build';
  if (path.startsWith('/item/')) return 'keep';
  if (/^\/(location|away|scan)/.test(path)) return 'take';
  if (path.startsWith('/packing')) return 'pack';
  if (/^\/(people|admin)/.test(path)) return 'manage';
  return 'find';
}
