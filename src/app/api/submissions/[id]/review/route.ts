import {
  apiError,
  conflict,
  handle,
  isUniqueViolation,
  json,
  notFound,
  unprocessable,
} from "@/lib/api/respond";
import { writeAudit } from "@/lib/audit/write";
import { requireRole } from "@/lib/auth/require-role";
import { getDb } from "@/lib/db";
import { recordVerification } from "@/lib/moderation/verify";
import { uuid } from "@/lib/validation/common";
import { ReviewInput } from "@/lib/validation/submissions";
import type { SubmissionRow } from "@/types/database";

type Ctx = { params: Promise<{ id: string }> };
const PUBLISHABLE = ["free", "free-with-registration", "free-with-limitations"];

class ReviewError extends Error {
  constructor(public readonly response: Response) {
    super("review error");
  }
}

/** PUT /api/submissions/{id}/review — reviewer or above approves or rejects (FR-009, FR-024). */
export const PUT = handle(async (request: Request, ctx: Ctx) => {
  const reviewer = await requireRole("reviewer");
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const input = ReviewInput.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  try {
    const result = await db.transaction(async (tx) => {
      const [s] = await tx.query<SubmissionRow>(
        `select * from submissions where id = $1 for update`,
        [id.data],
      );
      if (!s) throw new ReviewError(notFound("Submission not found"));
      if (s.status !== "pending")
        throw new ReviewError(conflict(`Submission is already ${s.status}`));

      if (input.decision === "reject") {
        const [row] = await tx.query<{ reviewed_at: string }>(
          `update submissions set status = 'rejected', review_notes = $2, reviewer = $3, reviewed_at = now()
            where id = $1 returning reviewed_at`,
          [s.id, input.review_notes, reviewer.id],
        );
        await writeAudit(tx, {
          actor: reviewer.id,
          action: "submission.reject",
          targetType: "submission",
          targetId: s.id,
          before: { status: "pending" },
          after: { status: "rejected" },
          reason: input.review_notes,
        });
        return { id: s.id, status: "rejected", reviewed_at: row!.reviewed_at };
      }

      if (!PUBLISHABLE.includes(s.free_access_status)) {
        throw new ReviewError(
          unprocessable("Only free resources can be approved; set a free access status first"),
        );
      }
      const topicId = input.topic_id ?? s.topic_id;
      if (!topicId)
        throw new ReviewError(unprocessable("Choose a topic for this resource before approving"));

      const [resource] = await tx.query<{ id: string }>(
        `insert into resources (title, url, description, learning_outcome, resource_type, skill_level,
                                access_requirements, free_access_status, citation, status)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft') returning id`,
        [
          s.title,
          s.url,
          s.description,
          s.learning_outcome,
          s.resource_type,
          s.skill_level,
          s.access_requirements,
          s.free_access_status,
          s.citation,
        ],
      );
      await tx.query(
        `insert into resource_topics (resource_id, topic_id, is_primary) values ($1, $2, true)`,
        [resource!.id, topicId],
      );
      await recordVerification(
        tx,
        "resource",
        resource!.id,
        reviewer.id,
        "pass",
        `Approved from submission ${s.id}`,
      );
      const [row] = await tx.query<{ reviewed_at: string }>(
        `update submissions set status = 'approved', review_notes = $2, reviewer = $3, reviewed_at = now()
          where id = $1 returning reviewed_at`,
        [s.id, input.review_notes ?? null, reviewer.id],
      );
      await writeAudit(tx, {
        actor: reviewer.id,
        action: "submission.approve",
        targetType: "submission",
        targetId: s.id,
        before: { status: "pending" },
        after: { status: "approved", resource_id: resource!.id },
        reason: input.review_notes ?? null,
      });
      return {
        id: s.id,
        status: "approved",
        reviewed_at: row!.reviewed_at,
        resource_id: resource!.id,
      };
    });
    return json(result);
  } catch (err) {
    if (err instanceof ReviewError) return err.response;
    if (isUniqueViolation(err)) return conflict("A resource with this URL already exists");
    if (
      typeof err === "object" &&
      err &&
      "code" in err &&
      (err as { code: string }).code === "23503"
    ) {
      return apiError(422, "validation_failed", "Unknown topic");
    }
    throw err;
  }
});
