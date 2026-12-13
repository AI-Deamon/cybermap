import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/submissions/route";
import { PUT as review } from "@/app/api/submissions/[id]/review/route";
import { setSessionResolver } from "@/lib/auth/session";
import { createTestDb, makeDomain, makeTopic, makeUser, type TestDb } from "../helpers/db";
import { ctx, req, signInAs } from "../helpers/auth";

let t: TestDb;
let topicId: string;
let member: Awaited<ReturnType<typeof makeUser>>;
let reviewer: Awaited<ReturnType<typeof makeUser>>;

async function submit(over: Record<string, unknown> = {}) {
  signInAs(member);
  const res = await POST(
    req("/api/submissions", {
      json: {
        title: "Submitted guide",
        url: `https://example.net/${crypto.randomUUID()}`,
        resource_type: "tutorial",
        skill_level: "beginner",
        free_access_status: "free",
        citation: "Original Author",
        topic_id: topicId,
        ...over,
      },
    }),
  );
  return (await res.json()).id as string;
}
const decide = (id: string, json: unknown) =>
  review(req(`/api/submissions/${id}/review`, { method: "PUT", json }), ctx({ id }));

beforeAll(async () => {
  t = await createTestDb();
  topicId = await makeTopic(t.db, await makeDomain(t.db));
  member = await makeUser(t.db);
  reviewer = await makeUser(t.db, "reviewer");
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("submission review (T081)", () => {
  it("approval publishes a verified resource in one transaction and audits it", async () => {
    const id = await submit();
    signInAs(reviewer);
    const res = await decide(id, { decision: "approve" });
    expect(res.status).toBe(200);
    const { resource_id } = await res.json();
    const [r] = await t.db.query<Record<string, unknown>>(
      `select status, citation, verifier, last_verified from resources where id = $1`,
      [resource_id],
    );
    expect(r).toMatchObject({
      status: "published",
      citation: "Original Author",
      verifier: reviewer.id,
    });
    expect(r!.last_verified).not.toBeNull();
    expect(
      await t.db.query(
        `select 1 from resource_topics where resource_id = $1 and topic_id = $2 and is_primary`,
        [resource_id, topicId],
      ),
    ).toHaveLength(1);
    expect(
      await t.db.query(
        `select 1 from verification_history where resource_id = $1 and source = 'manual' and verifier = $2`,
        [resource_id, reviewer.id],
      ),
    ).toHaveLength(1);
    expect(
      await t.db.query(
        `select 1 from audit_logs where action = 'submission.approve' and target_id = $1 and actor = $2`,
        [id, reviewer.id],
      ),
    ).toHaveLength(1);
    expect((await decide(id, { decision: "approve" })).status).toBe(409);
  });

  it("refuses to approve paid or unknown access claims", async () => {
    for (const status of ["paid", "unknown"]) {
      const id = await submit({ free_access_status: status });
      signInAs(reviewer);
      expect((await decide(id, { decision: "approve" })).status).toBe(422);
    }
  });

  it("reject needs notes; rejected submissions are kept and audited", async () => {
    const id = await submit();
    signInAs(reviewer);
    expect((await decide(id, { decision: "reject" })).status).toBe(422);
    expect((await decide(id, { decision: "reject", review_notes: "  " })).status).toBe(422);
    expect(
      (await decide(id, { decision: "reject", review_notes: "Requires a paid subscription" }))
        .status,
    ).toBe(200);
    const [s] = await t.db.query<{ status: string; review_notes: string }>(
      `select status, review_notes from submissions where id = $1`,
      [id],
    );
    expect(s).toEqual({ status: "rejected", review_notes: "Requires a paid subscription" });
    expect(
      await t.db.query(
        `select 1 from audit_logs where action = 'submission.reject' and target_id = $1`,
        [id],
      ),
    ).toHaveLength(1);
  });

  it("403 for community members, 404 for unknown ids", async () => {
    const id = await submit();
    signInAs(member);
    expect((await decide(id, { decision: "approve" })).status).toBe(403);
    signInAs(reviewer);
    expect((await decide(crypto.randomUUID(), { decision: "approve" })).status).toBe(404);
  });
});
