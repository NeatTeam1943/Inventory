import { editActions } from './edits';
import { packingActions } from './packing';
import { Refused, type Actions, type Args } from './refused';
import { stockActions } from './stock';
import { read } from './views';
import { ME, type World } from './world';

const actions: Actions = { ...stockActions, ...packingActions, ...editActions };

/** The made-up data while a chapter runs. It can be saved and put back, for going back a step. */
export class PracticeData {
  constructor(private world: World) {}
  save = () => JSON.stringify(this.world);
  restore = (saved: string) => { this.world = JSON.parse(saved) as World; };
  rows = (table: string) => read(this.world, table);

  /** Runs a function of the database. A refused one changes nothing. */
  call = (fn: string, args: Args = {}): unknown => {
    const before = this.save();
    try {
      if (!actions[fn]) throw new Refused('הפעולה הזאת לא חלק מההדגמה');
      return actions[fn](this.world, args);
    } catch (e) { this.restore(before); throw e; }
  };
}

type Row = Record<string, unknown>;
interface Order { ascending?: boolean; nullsFirst?: boolean }

/** A query as lib/api builds them: the filters it uses, and then the rows. */
class Query implements PromiseLike<{ data: Row[]; error: null }> {
  private orders: [string, Order][] = [];
  constructor(private rows: Row[]) {}
  select() { return this; }
  eq(column: string, value: unknown) { this.rows = this.rows.filter((r) => r[column] === value); return this; }
  in(column: string, values: unknown[]) { this.rows = this.rows.filter((r) => values.includes(r[column])); return this; }
  limit() { return this; }
  order(column: string, order: Order = {}) { this.orders.push([column, order]); return this; }
  private compare = (x: Row, y: Row) => {
    for (const [column, { ascending = true, nullsFirst = !ascending }] of this.orders) {
      const a = x[column], b = y[column];
      if (a === b) continue;
      if (a == null || b == null) return (a == null) === nullsFirst ? -1 : 1;
      const by = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'he', { numeric: true });
      if (by) return ascending ? by : -by;
    }
    return 0;
  };
  then<A, B = never>(ok?: ((v: { data: Row[]; error: null }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve({ data: [...this.rows].sort(this.compare), error: null }).then(ok, bad);
  }
}

/** Stands where the connection to Supabase is on the real site, for what the site uses of it. */
export function practiceClient(data: PracticeData) {
  const session = { access_token: 'practice', user: { id: ME } };
  const rpc = async (fn: string, args: Args) => {
    try { return { data: structuredClone(data.call(fn, args)) ?? null, error: null }; }
    catch (e) { return { data: null, error: { message: (e as Error).message, details: (e as Refused).detail } }; }
  };
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => {},
    },
    schema: () => ({ from: (table: string) => new Query(data.rows(table)), rpc }),
  };
}
