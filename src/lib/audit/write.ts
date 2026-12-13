import type { Db } from "@/lib/db";

export type AuditTarget =
  "resource" | "contribution_project" | "submission" | "report" | "user" | "job";

export interface AuditEntry {
  /** users.id; null for scheduled jobs. */
  actor: string | null;
  /** e.g. submission.approve, resource.flag, role.change, job.daily_run */
  action: string;
  targetType: AuditTarget;
  /** null only for job rows. */
  targetId: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}

/** Appends one audit_logs row. Call inside the same transaction as the change it records. */
export async function writeAudit(db: Db, e: AuditEntry): Promise<void> {
  await db.query(
    `insert into audit_logs (actor, action, target_type, target_id, before, after, reason)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
    [
      e.actor,
      e.action,
      e.targetType,
      e.targetId,
      e.before === undefined ? null : JSON.stringify(e.before),
      e.after === undefined ? null : JSON.stringify(e.after),
      e.reason ?? null,
    ],
  );
}
