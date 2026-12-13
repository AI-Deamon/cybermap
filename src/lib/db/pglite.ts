// PGlite (Postgres in WebAssembly) backing for tests and E2E fixture mode.
// Never used in production.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "./types";

/**
 * Stand-in for what Supabase provides before our migrations run: the anon /
 * authenticated / service_role roles, the auth schema with auth.uid(), and
 * Supabase's default grants on the public schema.
 */
export const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;

function runSqlDir(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(join(dir, f), "utf8"));
}

export function wrapPglite(pg: { query: PGlite["query"] }, txRunner?: PGlite["transaction"]): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      return (await pg.query<T>(text, params)).rows;
    },
    async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
      if (!txRunner) return fn(wrapPglite(pg));
      return txRunner((tx) => fn(wrapPglite(tx)));
    },
  };
}

/** A fresh in-memory database with migrations (and optionally seeds) applied. */
export async function createPgliteDb(
  opts: { seed?: boolean; fixtures?: boolean } = {},
): Promise<{ pg: PGlite; db: Db }> {
  const pg = new PGlite();
  await pg.exec(SUPABASE_SHIM);
  const root = process.cwd();
  for (const sql of runSqlDir(join(root, "supabase", "migrations"))) await pg.exec(sql);
  if (opts.seed) for (const sql of runSqlDir(join(root, "supabase", "seed"))) await pg.exec(sql);
  if (opts.fixtures)
    for (const sql of runSqlDir(join(root, "supabase", "fixtures"))) await pg.exec(sql);
  return { pg, db: wrapPglite(pg, pg.transaction.bind(pg)) };
}
