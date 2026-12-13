import { handle, json, notFound } from "@/lib/api/respond";
import { writeAudit } from "@/lib/audit/write";
import { requireRole } from "@/lib/auth/require-role";
import { getDb } from "@/lib/db";
import { uuid } from "@/lib/validation/common";
import { ReportResolution } from "@/lib/validation/submissions";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/reports/{id} — resolve a report; flag_resource hides the resource (FR-018). */
export const PUT = handle(async (request: Request, ctx: Ctx) => {
  const reviewer = await requireRole("reviewer");
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const input = ReportResolution.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [report] = await tx.query<{
      id: string;
      status: string;
      resource_id: string;
      reason: string;
    }>(`select id, status, resource_id, reason from resource_reports where id = $1 for update`, [
      id.data,
    ]);
    if (!report) return null;
    await tx.query(`update resource_reports set status = $2, resolution_notes = $3 where id = $1`, [
      report.id,
      input.status,
      input.notes ?? null,
    ]);
    await writeAudit(tx, {
      actor: reviewer.id,
      action: "report.resolve",
      targetType: "report",
      targetId: report.id,
      before: { status: report.status },
      after: { status: input.status, flag_resource: input.flag_resource },
      reason: input.notes ?? null,
    });
    let resourceStatus: string | null = null;
    if (input.flag_resource) {
      const [before] = await tx.query<{ status: string }>(
        `select status from resources where id = $1 for update`,
        [report.resource_id],
      );
      await tx.query(
        `update resources set status = 'flagged' where id = $1 and status <> 'archived'`,
        [report.resource_id],
      );
      resourceStatus = before!.status === "archived" ? "archived" : "flagged";
      await writeAudit(tx, {
        actor: reviewer.id,
        action: "resource.flag",
        targetType: "resource",
        targetId: report.resource_id,
        before: { status: before!.status },
        after: { status: resourceStatus },
        reason: `Report ${report.id}: ${report.reason}`,
      });
    }
    return { id: report.id, status: input.status, resource_status: resourceStatus };
  });
  return result ? json(result) : notFound("Report not found");
});
