// Applies supabase/migrations/*.sql in order, once each.
// Uses MIGRATION_DATABASE_URL (a session connection, port 5432) when set, else DATABASE_URL.
import postgres from "postgres";
import { join } from "node:path";
import { sqlFiles } from "./sql-files";

const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
// Migrations need a session connection (port 5432), not the transaction pooler.
const sql = postgres(url, { max: 1, prepare: false });

await sql`create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
const done = new Set(
  (await sql<{ name: string }[]>`select name from public.schema_migrations`).map((r) => r.name),
);
for (const { name, sql: text } of sqlFiles(join(process.cwd(), "supabase", "migrations"))) {
  if (done.has(name)) continue;
  await sql.begin(async (tx) => {
    await tx.unsafe(text);
    await tx`insert into public.schema_migrations (name) values (${name})`;
  });
  console.log(`applied ${name}`);
}
await sql.end();
