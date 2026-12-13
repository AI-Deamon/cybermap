// Runs the daily job once against DATABASE_URL (same code as GET /api/cron/daily).
import { createPostgresDb } from "@/lib/db/postgres";
import { runDaily } from "@/lib/jobs/daily";

async function main() {
  const summary = await runDaily(createPostgresDb(), {
    budgetMs: Number(process.env.LINK_CHECK_BUDGET_MS) || 50_000,
  });
  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.errors.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
