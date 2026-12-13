import { writeAudit } from "@/lib/audit/write";
import type { Db } from "@/lib/db/types";

export type VerifyResult = "pass" | "fail" | "needs_update";
type Kind = "resource" | "contribution_project";

const TABLE: Record<Kind, { table: string; fk: string }> = {
  resource: { table: "resources", fk: "resource_id" },
  contribution_project: { table: "contribution_projects", fk: "contribution_project_id" },
};

export class VerifyError extends Error {
  constructor(
    public readonly status: 404 | 422,
    message: string,
  ) {
    super(message);
  }
}

/**
 * A maintainer verification (FR-009, FR-010): pass publishes, fail/needs_update flags.
 * Appends a manual VerificationRecord and an audit row in the caller's transaction.
 */
export async function recordVerification(
  tx: Db,
  kind: Kind,
  id: string,
  verifier: string,
  result: VerifyResult,
  notes?: string,
): Promise<{ status: string; updated_at: string }> {
  const { table, fk } = TABLE[kind];
  const [before] = await tx.query<{ status: string; free_access_status?: string }>(
    `select * from ${table} where id = $1 for update`,
    [id],
  );
  if (!before) throw new VerifyError(404, "Not found");
  if (
    kind === "resource" &&
    result === "pass" &&
    !["free", "free-with-registration", "free-with-limitations"].includes(
      before.free_access_status!,
    )
  ) {
    throw new VerifyError(
      422,
      "Only free resources can be published (set free_access_status first)",
    );
  }
  const status = result === "pass" ? "published" : "flagged";
  const [after] = await tx.query<{ status: string; updated_at: string }>(
    `update ${table} set status = $2,
            last_verified = case when $3 = 'pass' then current_date else last_verified end,
            verifier = case when $3 = 'pass' then $4::uuid else verifier end,
            updated_at = now()
      where id = $1 returning status, updated_at::text`,
    [id, status, result, verifier],
  );
  await tx.query(
    `insert into verification_history (${fk}, source, verifier, result, notes) values ($1, 'manual', $2, $3, $4)`,
    [id, verifier, result, notes ?? null],
  );
  await writeAudit(tx, {
    actor: verifier,
    action: `${kind}.verify`,
    targetType: kind,
    targetId: id,
    before: { status: before.status },
    after: { status, result },
    reason: notes ?? null,
  });
  return after!;
}
