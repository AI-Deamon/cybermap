import { handle, json, notFound, tooManyRequests } from "@/lib/api/respond";
import { getSessionUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { clientIp, hashClientKey } from "@/lib/security/client-key";
import { checkReportLimit } from "@/lib/security/rate-limit";
import { uuid } from "@/lib/validation/common";
import { ReportInput } from "@/lib/validation/submissions";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/resources/{id}/reports — anyone may report; rate-limited (FR-011). */
export const POST = handle(async (request: Request, ctx: Ctx) => {
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const input = ReportInput.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  const [resource] = await db.query(
    `select 1 from resources where id = $1 and status = 'published'`,
    [id.data],
  );
  if (!resource) return notFound("Resource not found");

  const user = await getSessionUser().catch(() => null);
  const keyHash = user ? null : hashClientKey(clientIp(request));
  const limit = await checkReportLimit(db, user ? { userId: user.id } : { keyHash: keyHash! });
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const [row] = await db.query<{ id: string }>(
    `insert into resource_reports (resource_id, reason, details, reporter, reporter_key_hash)
     values ($1, $2, $3, $4, $5) returning id`,
    [id.data, input.reason, input.details || null, user?.id ?? null, keyHash],
  );
  return json({ id: row!.id, status: "open" }, 201);
});
