import { handle, json, notFound, unprocessable } from "@/lib/api/respond";
import { requireRole } from "@/lib/auth/require-role";
import { getDb } from "@/lib/db";
import { VerifyError, recordVerification } from "@/lib/moderation/verify";
import { uuid } from "@/lib/validation/common";
import { VerifyInput } from "@/lib/validation/submissions";

type Ctx = { params: Promise<{ id: string }> };

/** PUT /api/contribution-projects/{id}/verify — maintainer verification (FR-009, FR-010). */
export const PUT = handle(async (request: Request, ctx: Ctx) => {
  const maintainer = await requireRole("maintainer");
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const { result, notes } = VerifyInput.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  try {
    const row = await db.transaction((tx) =>
      recordVerification(tx, "contribution_project", id.data, maintainer.id, result, notes),
    );
    return json({
      contribution_project_id: id.data,
      result,
      status: row.status,
      updated_at: row.updated_at,
    });
  } catch (err) {
    if (err instanceof VerifyError)
      return err.status === 404 ? notFound() : unprocessable(err.message);
    throw err;
  }
});
