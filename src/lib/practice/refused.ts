import type { World } from './world';

/** The database said no. `detail` is what the site reads to offer a way to go on. */
export class Refused extends Error {
  constructor(message: string, readonly detail?: string) { super(message); }
}

/** The functions of the database that the guide uses, by their names there. */
// The arguments come from lib/api as they are sent to the server, without types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Args = Record<string, any>;
export type Actions = Record<string, (w: World, args: Args) => unknown>;
