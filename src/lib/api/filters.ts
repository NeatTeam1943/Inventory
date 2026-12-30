interface Filterable<Q> {
  eq(column: string, value: number): Q;
  in(column: string, values: number[]): Q;
}

/** Keeps the rows whose columns have these ids. A column without an id is not filtered. */
export function whereIn<Q extends Filterable<Q>>(query: Q, ids: Record<string, number | number[] | undefined>): Q {
  return Object.entries(ids).reduce((q, [column, id]) => {
    if (Array.isArray(id)) return q.in(column, id);
    return id ? q.eq(column, id) : q;
  }, query);
}
