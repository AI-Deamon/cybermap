import type { Db } from "@/lib/db/types";

export const REPORT_LIMITS = { anonymous: 5, signedIn: 20, windowSeconds: 3600 } as const;

export type RateResult = { ok: true } | { ok: false; retryAfter: number };

/**
 * Report rate limit (FR-011), counted over resource_reports in the last hour:
 * 5 per hashed client key when anonymous, 20 per user when signed in.
 */
export async function checkReportLimit(
  db: Db,
  who: { userId: string } | { keyHash: string },
): Promise<RateResult> {
  const [column, value, limit] =
    "userId" in who
      ? ["reporter", who.userId, REPORT_LIMITS.signedIn]
      : ["reporter_key_hash", who.keyHash, REPORT_LIMITS.anonymous];
  const [row] = await db.query<{ n: number; oldest: string | null }>(
    `select count(*)::int as n, min(created_at)::text as oldest from resource_reports
      where ${column} = $1 and created_at > now() - make_interval(secs => $2)`,
    [value, REPORT_LIMITS.windowSeconds],
  );
  if (row!.n < limit) return { ok: true };
  const oldest = row!.oldest ? new Date(row!.oldest).getTime() : Date.now();
  const retryAfter = Math.max(
    1,
    Math.ceil((oldest + REPORT_LIMITS.windowSeconds * 1000 - Date.now()) / 1000),
  );
  return { ok: false, retryAfter };
}

/**
 * Best-effort in-memory limiter for the AI endpoint, keyed by hashed client key. Per server
 * instance only: it stops one client from draining the shared model quota, without storing
 * anything in ai_query_log (FR-022 forbids identifiers there).
 */
export function createMemoryLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return (key: string): RateResult => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((x) => x > t - windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return { ok: false, retryAfter: Math.max(1, Math.ceil((recent[0]! + windowMs - t) / 1000)) };
    }
    recent.push(t);
    hits.set(key, recent);
    if (hits.size > 10_000) hits.delete(hits.keys().next().value!); // bound memory
    return { ok: true };
  };
}

export const MAX_PENDING_SUBMISSIONS = 10;
