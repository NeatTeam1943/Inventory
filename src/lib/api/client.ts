import { clearCache } from '../cache';
import { inv } from '../supabase';
import { checkVersion } from '../version';

// Errors from the database come back in Hebrew already (raise exception '...').
export class ApiError extends Error {
  constructor(message: string, readonly detail?: string) { super(message); }
}

type Answer = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/** A table or view of the inventory, to add filters to. */
export const from = (table: string, columns = '*') => inv().from(table).select(columns);

export async function rows<T>(query: Answer): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new ApiError(error.message);
  return (data ?? []) as T[];
}

export const firstRow = async <T>(query: Answer): Promise<T | null> => (await rows<T>(query))[0] ?? null;

const NO_SUCH_FUNCTION = 'PGRST202';

/** Calls a function of the database. Every change goes through one. */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // JSON drops undefined values, and the server finds a function by the names of
  // the arguments it gets: one missing name and it answers "Could not find the function".
  const all = Object.fromEntries(Object.entries(args).map(([name, value]) => [name, value ?? null]));
  const { data, error } = await inv().rpc(fn, all);
  clearCache();   // every rpc is a change; also after an error, which may have come after saving
  if (error?.code === NO_SUCH_FUNCTION) {   // usually this tab runs an old version of the site
    checkVersion();
    throw new ApiError('השמירה נכשלה. ייתכן שהאתר פתוח בגרסה ישנה: כדאי לרענן את הדף ולנסות שוב.');
  }
  if (error) throw new ApiError(error.message, error.details);
  return data as T;
}
