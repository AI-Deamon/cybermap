// Runs supabase/seed/*.sql in order against DATABASE_URL. Seed files are idempotent.
import postgres from "postgres";
import { join } from "node:path";
import { sqlFiles } from "./sql-files";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
const sql = postgres(url, { max: 1, prepare: false });
for (const { name, sql: text } of sqlFiles(join(process.cwd(), "supabase", "seed"))) {
  await sql.begin((tx) => tx.unsafe(text));
  console.log(`seeded ${name}`);
}
await sql.end();
