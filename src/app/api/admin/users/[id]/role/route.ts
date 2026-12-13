import { conflict, handle, json, notFound } from "@/lib/api/respond";
import { writeAudit } from "@/lib/audit/write";
import { requireRole } from "@/lib/auth/require-role";
import { getDb } from "@/lib/db";
import { uuid } from "@/lib/validation/common";
import { RoleChange } from "@/lib/validation/submissions";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/admin/users/{id}/role — administrator only; never removes the last administrator. */
export const PUT = handle(async (request: Request, ctx: Ctx) => {
  const admin = await requireRole("administrator");
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const { role, reason } = RoleChange.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    // Lock every administrator row so two demotions can't race past the last-admin check.
    const admins = await tx.query<{ id: string }>(
      `select u.id from users u join roles r on r.id = u.role_id where r.name = 'administrator' for update of u`,
    );
    const [target] = await tx.query<{ id: string; role: string }>(
      `select u.id, r.name as role from users u join roles r on r.id = u.role_id where u.id = $1 for update of u`,
      [id.data],
    );
    if (!target) return "not_found" as const;
    if (target.role === "administrator" && role !== "administrator" && admins.length <= 1)
      return "last_admin" as const;
    await tx.query(
      `update users set role_id = (select id from roles where name = $2) where id = $1`,
      [target.id, role],
    );
    await writeAudit(tx, {
      actor: admin.id,
      action: "role.change",
      targetType: "user",
      targetId: target.id,
      before: { role: target.role },
      after: { role },
      reason: reason ?? null,
    });
    return { id: target.id, role };
  });
  if (result === "not_found") return notFound("User not found");
  if (result === "last_admin") return conflict("Can't remove the last administrator");
  return json(result);
});
