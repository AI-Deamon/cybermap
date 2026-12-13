/** Minimal database interface shared by production (postgres.js) and tests (PGlite). */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  /** Runs fn in a transaction. Calling it on a transaction handle reuses that transaction. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}
