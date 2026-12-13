// Deletes AI query logs older than 90 days (FR-022) against DATABASE_URL.
import { createPostgresDb } from "@/lib/db/postgres";
import { purgeAiQueries } from "@/lib/jobs/purge-ai-queries";

async function main() {
  console.log(`purged ${await purgeAiQueries(createPostgresDb())} rows`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
