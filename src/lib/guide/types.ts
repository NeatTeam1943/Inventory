import type { Args } from '../practice/refused';

/** Something on the page: a selector, a way to find it, or several of these (the first that is there). */
export type Target = string | (() => Element | null | undefined) | Target[];

/** Something the guide does on the page by itself, to show it. `isFast`: no need to do it slowly any more. */
export type Act = (isFast: () => boolean) => Promise<void>;

export interface Step {
  /** Opens this page first. Without it, the step goes on from where the one before it left. */
  page?: string;
  /** What to light up. When it isn't there, the step is shown without it. */
  at?: Target;
  title: string;
  text: string;
  /** Done when the step opens: fills a form, ticks the rest of a list. */
  acts?: Act[];
  /** The step ends with a press, by the person or by the guide: on what is lit up (true), or on something in it. */
  press?: true | Target;
  /** The permission this takes. Whoever doesn't have it sees the step with a note. */
  by?: string;
}

export interface Chapter {
  id: string; name: string; about: string;
  /** Without it, everyone gets the chapter. */
  isFor?: (can: (perm: string) => boolean) => boolean;
  /** In the practice everyone may do these, to see the whole process. */
  allows?: string[];
  /** Brings the made-up workshop to where the chapter starts. */
  prepare?: (call: (fn: string, args: Args) => unknown) => void;
  steps: Step[];
}

/** Steps only for some people. */
export const when = (fits: boolean, ...steps: Step[]): Step[] => (fits ? steps : []);
