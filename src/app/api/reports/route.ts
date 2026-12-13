import { z } from "zod";
import { handle, json } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/require-role";
import { getDb } from "@/lib/db";
import { parseQuery, uuid } from "@/lib/validation/common";

const Query = z.object({
  status: z.enum(["open", "reviewed", "dismissed"]).default("open"),
  resource_id: uuid.optional(),
});

/** GET /api/reports — reviewer queue. Reporter identity and key hash are never returned. */
export const GET = handle(async (request: Request) => {
  await requireRole("reviewer");
  const { status, resource_id } = parseQuery(Query, request.url);
  const db = await getDb();
  const reports = await db.query(
    `select rr.id, rr.resource_id, r.title as resource_title, r.url as resource_url, r.status as resource_status,
            rr.reason, rr.details, rr.status, rr.resolution_notes, rr.created_at, (rr.reporter is null) as is_anonymous
       from resource_reports rr join resources r on r.id = rr.resource_id
      where rr.status = $1 and ($2::uuid is null or rr.resource_id = $2::uuid)
      order by rr.created_at asc`,
    [status, resource_id ?? null],
  );
  return json({ reports });
});
