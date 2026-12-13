import { writeAudit } from "@/lib/audit/write";
import type { Db } from "@/lib/db/types";
import { log } from "@/lib/log";
import { runLinkCheck, type LinkCheckOptions } from "./link-check";
import { purgeAiQueries } from "./purge-ai-queries";
import { listReverificationDue } from "./reverification-due";

export interface DailySummary {
  checked: number;
  failed: number;
  flagged: number;
  due: number;
  purged: number;
  duration_ms: number;
  errors: string[];
}

/** The daily job: link check → reverification-due → AI log purge, each isolated, then one audit row. */
export async function runDaily(
  db: Db,
  opts: { budgetMs: number; fetcher?: LinkCheckOptions["fetcher"] },
): Promise<DailySummary> {
  const start = Date.now();
  const s: DailySummary = {
    checked: 0,
    failed: 0,
    flagged: 0,
    due: 0,
    purged: 0,
    duration_ms: 0,
    errors: [],
  };
  const step = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      s.errors.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
      log("error", "job.step_failed", { step: name, message: String(err) });
    }
  };
  await step("link_check", async () => {
    const r = await runLinkCheck(db, { budgetMs: opts.budgetMs, fetcher: opts.fetcher });
    Object.assign(s, { checked: r.checked, failed: r.failed, flagged: r.flagged });
  });
  await step("reverification_due", async () => {
    s.due = (await listReverificationDue(db)).length;
  });
  await step("purge_ai_queries", async () => {
    s.purged = await purgeAiQueries(db);
  });
  s.duration_ms = Date.now() - start;
  await writeAudit(db, {
    actor: null,
    action: "job.daily_run",
    targetType: "job",
    targetId: null,
    after: s,
  });
  log("info", "job.daily_run", { ...s });
  return s;
}
