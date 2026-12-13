import { handle, json, notFound } from "@/lib/api/respond";
import { getResource } from "@/lib/db/resources";
import { getSessionUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/roles";
import { uuid } from "@/lib/validation/common";
import { requireRole } from "@/lib/auth/require-role";
import { writeAudit } from "@/lib/audit/write";
import { getDb } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/resources/{id} — deep link (FR-014). Unpublished: maintainers only. */
export const GET = handle(async (_request: Request, ctx: Ctx) => {
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const user = await getSessionUser().catch(() => null);
  const resource = await getResource(id.data, hasRole(user?.role, "reviewer"));
  return resource ? json(resource) : notFound("Resource not found");
});

/** DELETE /api/resources/{id} — archive, keeping history (FR-019). Maintainer or above. */
export const DELETE = handle(async (_request: Request, ctx: Ctx) => {
  const maintainer = await requireRole("maintainer");
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const db = await getDb();
  const done = await db.transaction(async (tx) => {
    const [before] = await tx.query<{ status: string }>(
      `select status from resources where id = $1 for update`,
      [id.data],
    );
    if (!before) return false;
    await tx.query(`update resources set status = 'archived' where id = $1`, [id.data]);
    await writeAudit(tx, {
      actor: maintainer.id,
      action: "resource.archive",
      targetType: "resource",
      targetId: id.data,
      before: { status: before.status },
      after: { status: "archived" },
    });
    return true;
  });
  return done ? new Response(null, { status: 204 }) : notFound("Resource not found");
});
