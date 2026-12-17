import type { SupabaseClient } from "@supabase/supabase-js";

// A stand-in for the Supabase client's query builder, for tests. It records
// every query (table, operation, filters, order, range) and answers with what
// the test queued for that table. Nothing here talks to a real service.

export type RecordedQuery = {
  table: string;
  op: "select" | "insert" | "update" | "upsert" | "rpc";
  columns?: string;
  options?: unknown;
  payload?: unknown;
  filters: [string, string, unknown][];
  order: [string, unknown][];
  range?: [number, number];
  limit?: number;
  single?: boolean;
};

export type QueuedAnswer = {
  data?: unknown;
  error?: { message: string } | null;
  count?: number | null;
};

export function fakeSupabase() {
  const queries: RecordedQuery[] = [];
  const answers = new Map<string, QueuedAnswer[]>();
  /** Answers for a table when nothing is queued: by default, no rows. */
  const fallbacks = new Map<string, (query: RecordedQuery) => QueuedAnswer>();

  function answerFor(query: RecordedQuery): QueuedAnswer {
    const queued = answers.get(query.table)?.shift();
    const answer = queued ?? fallbacks.get(query.table)?.(query) ?? { data: query.single ? null : [] };
    return { data: null, error: null, count: null, ...answer };
  }

  function from(table: string) {
    const query: RecordedQuery = { table, op: "select", filters: [], order: [] };
    queries.push(query);
    const filter = (kind: string) => (column: string, value: unknown) => {
      query.filters.push([kind, column, value]);
      return chain;
    };
    const chain = {
      select(columns?: string, options?: unknown) {
        query.columns = columns;
        query.options = options;
        return chain;
      },
      insert(payload: unknown) {
        query.op = "insert";
        query.payload = payload;
        return chain;
      },
      update(payload: unknown) {
        query.op = "update";
        query.payload = payload;
        return chain;
      },
      upsert(payload: unknown, options?: unknown) {
        query.op = "upsert";
        query.payload = payload;
        query.options = options;
        return chain;
      },
      eq: filter("eq"),
      gte: filter("gte"),
      lt: filter("lt"),
      lte: filter("lte"),
      in: filter("in"),
      is: filter("is"),
      order(column: string, options?: unknown) {
        query.order.push([column, options]);
        return chain;
      },
      range(start: number, end: number) {
        query.range = [start, end];
        return chain;
      },
      limit(count: number) {
        query.limit = count;
        return chain;
      },
      maybeSingle() {
        query.single = true;
        return Promise.resolve(answerFor(query));
      },
      single() {
        query.single = true;
        return Promise.resolve(answerFor(query));
      },
      then<T>(resolve: (value: QueuedAnswer) => T, reject?: (reason: unknown) => T) {
        return Promise.resolve(answerFor(query)).then(resolve, reject);
      },
    };
    return chain;
  }

  /** A database function call, recorded as the table `rpc:<name>` with its arguments as the payload. */
  function rpc(name: string, args?: unknown) {
    const query: RecordedQuery = { table: `rpc:${name}`, op: "rpc", payload: args, filters: [], order: [] };
    queries.push(query);
    return Promise.resolve(answerFor(query));
  }

  return {
    client: { from, rpc } as unknown as SupabaseClient,
    queries,
    /** Queues the answer to the next query of a table. */
    answer(table: string, answer: QueuedAnswer) {
      answers.set(table, [...(answers.get(table) ?? []), answer]);
    },
    /** Answers every further query of a table with what `make` returns. */
    always(table: string, make: (query: RecordedQuery) => QueuedAnswer) {
      fallbacks.set(table, make);
    },
  };
}
