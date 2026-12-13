import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/submissions/route";
import { setSessionResolver } from "@/lib/auth/session";
import {
  createTestDb,
  makeDomain,
  makeResource,
  makeTopic,
  makeUser,
  type TestDb,
} from "../helpers/db";
import { req, signInAs, signOut } from "../helpers/auth";

let t: TestDb;
let topicId: string;
const body = (over: Record<string, unknown> = {}) => ({
  title: "Great XSS guide",
  url: `https://example.net/${crypto.randomUUID()}`,
  description: "Covers the basics",
  resource_type: "tutorial",
  skill_level: "beginner",
  free_access_status: "free",
  citation: "Jane Doe",
  topic_id: topicId,
  ...over,
});

beforeAll(async () => {
  t = await createTestDb();
  topicId = await makeTopic(t.db, await makeDomain(t.db));
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("submissions (T080)", () => {
  it("401 when anonymous, and nothing is stored", async () => {
    signOut();
    expect((await POST(req("/api/submissions", { json: body() }))).status).toBe(401);
    expect((await GET(req("/api/submissions"))).status).toBe(401);
    expect(await t.db.query("select 1 from submissions")).toHaveLength(0);
  });

  it("201 when signed in, with a queue position", async () => {
    signInAs(await makeUser(t.db));
    const res = await POST(req("/api/submissions", { json: body() }));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ status: "pending", review_queue_position: 1 });
  });

  it("422 on invalid input (missing citation, non-http url)", async () => {
    signInAs(await makeUser(t.db));
    expect((await POST(req("/api/submissions", { json: body({ citation: " " }) }))).status).toBe(
      422,
    );
    expect(
      (await POST(req("/api/submissions", { json: body({ url: "javascript:alert(1)" }) }))).status,
    ).toBe(422);
  });

  it("409 for a URL already in the catalog or pending", async () => {
    signInAs(await makeUser(t.db));
    const url = "https://example.net/existing";
    await makeResource(t.db, { url });
    expect((await POST(req("/api/submissions", { json: body({ url }) }))).status).toBe(409);
    const pending = "https://example.net/pending-one";
    expect((await POST(req("/api/submissions", { json: body({ url: pending }) }))).status).toBe(
      201,
    );
    expect((await POST(req("/api/submissions", { json: body({ url: pending }) }))).status).toBe(
      409,
    );
  });

  it("members see only their own submissions with status and notes; reviewers see the queue", async () => {
    const alice = await makeUser(t.db);
    signInAs(alice);
    await POST(req("/api/submissions", { json: body({ title: "Alice's" }) }));
    await t.db.query(
      `update submissions set status = 'rejected', review_notes = 'Paywalled' where title = 'Alice''s'`,
    );
    const mine = (await (await GET(req("/api/submissions"))).json()).submissions;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: "rejected", review_notes: "Paywalled" });

    signInAs(await makeUser(t.db, "reviewer"));
    const queue = (await (await GET(req("/api/submissions"))).json()).submissions;
    expect(queue.length).toBeGreaterThanOrEqual(2);
    expect(queue.every((s: { status: string }) => s.status === "pending")).toBe(true);
  });

  it("caps pending submissions per member at 10", async () => {
    signInAs(await makeUser(t.db));
    for (let i = 0; i < 10; i++)
      expect((await POST(req("/api/submissions", { json: body() }))).status).toBe(201);
    expect((await POST(req("/api/submissions", { json: body() }))).status).toBe(429);
  });
});
