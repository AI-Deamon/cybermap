import { timingSafeEqual } from "node:crypto";
import { apiError, handle, json } from "@/lib/api/respond";
import { getDb } from "@/lib/db";
import { runDaily } from "@/lib/jobs/daily";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** GET /api/cron/daily — Vercel Cron (GET only) with Authorization: Bearer $CRON_SECRET. */
export const GET = handle(async (request: Request) => {
  if (!authorized(request)) return apiError(401, "unauthorized");
  const budgetMs = Number(process.env.LINK_CHECK_BUDGET_MS) || 50_000;
  const { checked, failed, flagged, due, purged, duration_ms, errors } = await runDaily(
    await getDb(),
    { budgetMs },
  );
  return json({ checked, failed, flagged, due, purged, duration_ms, errors });
});
