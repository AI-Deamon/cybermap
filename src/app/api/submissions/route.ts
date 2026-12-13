import { z } from "zod";
import { apiError, conflict, handle, isUniqueViolation, json } from "@/lib/api/respond";
import { MAX_PENDING_SUBMISSIONS } from "@/lib/security/rate-limit";
import { requireUser } from "@/lib/auth/require-role";
import { hasRole } from "@/lib/auth/roles";
import { getDb } from "@/lib/db";
import { parseQuery } from "@/lib/validation/common";
import { SubmissionInput } from "@/lib/validation/submissions";

const ListQuery = z.object({
  status: z.enum(["pending", "approved", "rejected", "all"]).optional(),
});

/** POST /api/submissions — signed-in members suggest a resource (FR-007). */
export const POST = handle(async (request: Request) => {
  const user = await requireUser();
  const s = SubmissionInput.parse(await request.json().catch(() => ({})));
  const db = await getDb();
  const [dupe] = await db.query(
    `select 1 from resources where url = $1
     union all select 1 from submissions where url = $1 and status in ('pending', 'approved') limit 1`,
    [s.url],
  );
  if (dupe) return conflict("This URL is already in the catalog or waiting for review");
  const [{ n }] = (await db.query<{ n: number }>(
    `select count(*)::int as n from submissions where submitter = $1 and status = 'pending'`,
    [user.id],
  )) as [{ n: number }];
  if (n >= MAX_PENDING_SUBMISSIONS) {
    return apiError(
      429,
      "rate_limited",
      `You have ${n} submissions waiting for review. Please wait for some to be reviewed.`,
    );
  }
  try {
    const [row] = await db.query<{ id: string; position: number }>(
      `with ins as (
         insert into submissions (submitter, title, url, description, learning_outcome, resource_type, skill_level,
                                  access_requirements, free_access_status, citation, domain_id, topic_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning id)
       select ins.id, (select count(*)::int + 1 from submissions where status = 'pending') as position from ins`,
      [
        user.id,
        s.title,
        s.url,
        s.description,
        s.learning_outcome,
        s.resource_type,
        s.skill_level,
        s.access_requirements,
        s.free_access_status,
        s.citation,
        s.domain_id ?? null,
        s.topic_id ?? null,
      ],
    );
    return json({ id: row!.id, status: "pending", review_queue_position: row!.position }, 201);
  } catch (err) {
    if (isUniqueViolation(err)) return conflict("This URL was just submitted");
    throw err;
  }
});

/** GET /api/submissions — reviewers see the queue; members see only their own (FR-024). */
export const GET = handle(async (request: Request) => {
  const user = await requireUser();
  const { status } = parseQuery(ListQuery, request.url);
  const db = await getDb();
  const reviewer = hasRole(user.role, "reviewer");
  const effective = status ?? (reviewer ? "pending" : "all");
  const submissions = await db.query(
    `select s.id, s.submitter, u.github_username as submitter_username, s.title, s.url, s.description,
            s.resource_type, s.skill_level, s.free_access_status, s.citation, s.topic_id, t.name as topic_name,
            s.status, s.review_notes, s.submitted_at, s.reviewed_at
       from submissions s join users u on u.id = s.submitter left join topics t on t.id = s.topic_id
      where ($1::boolean or s.submitter = $2) and ($3 = 'all' or s.status = $3)
      order by ${reviewer && effective === "pending" ? "s.submitted_at asc" : "s.submitted_at desc"}`,
    [reviewer, user.id, effective],
  );
  return json({ submissions });
});
