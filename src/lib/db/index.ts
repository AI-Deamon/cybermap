import type { Db } from "./types";

export type { Db } from "./types";

let current: Db | null = null;
let pending: Promise<{ db: Db }> | null = null;

/**
 * Returns the process-wide database handle. In production this is a postgres.js
 * connection to Supabase's transaction pooler; tests install a PGlite handle with setDb().
 */
export async function getDb(): Promise<Db> {
  if (current) return current;
  if (isFixtureMode()) {
    // E2E / local preview without a database: in-process Postgres with seed data.
    pending ??= import("./pglite").then(({ createPgliteDb }) =>
      createPgliteDb({ seed: true, fixtures: true }),
    );
    current = (await pending).db;
    return current;
  }
  const { createPostgresDb } = await import("./postgres");
  current = createPostgresDb();
  return current;
}

/** Test hook: install a database handle (e.g. PGlite). Pass null to reset. */
export function setDb(db: Db | null): void {
  current = db;
}

/**
 * E2E fixture mode: an in-process database with test data and test sign-in.
 * Refuses to switch on when a real database is configured, so it can never shadow production.
 */
export function isFixtureMode(): boolean {
  return (
    process.env.E2E_FIXTURES === "1" &&
    !process.env.DATABASE_URL &&
    process.env.VERCEL_ENV !== "production"
  );
}
