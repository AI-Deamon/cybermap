import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as submit } from "@/app/api/submissions/route";
import { PUT as review } from "@/app/api/submissions/[id]/review/route";
import { PUT as resolveReport } from "@/app/api/reports/[id]/route";
import { POST as report } from "@/app/api/resources/[id]/reports/route";
import { GET as getResource, DELETE as archive } from "@/app/api/resources/[id]/route";
import { PUT as verifyResource } from "@/app/api/resources/[id]/verify/route";
import { PUT as verifyProject } from "@/app/api/contribution-projects/[id]/verify/route";
import { PUT as changeRole } from "@/app/api/admin/users/[id]/role/route";
import { GET as getTopic } from "@/app/api/topics/[id]/route";
import { POST as ai } from "@/app/api/ai-query/route";
import { requirePageRole } from "@/lib/auth/page-guard";
import { getSessionUser, lookupUser, setSessionResolver } from "@/lib/auth/session";
import { isFixtureMode } from "@/lib/db";
import {
  createTestDb,
  makeDomain,
  makeResource,
  makeTopic,
  makeUser,
  type TestDb,
} from "../helpers/db";
import { ctx, req, signInAs, signOut } from "../helpers/auth";

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

let t: TestDb;
let topicId: string;
let reviewer: Awaited<ReturnType<typeof makeUser>>;
let admin: Awaited<ReturnType<typeof makeUser>>;
const bad = ctx({ id: "not-a-uuid" });
const garbage = (method = "POST") =>
  new Request("http://localhost/x", {
    method,
    body: "{not json",
    headers: { "content-type": "application/json" },
  });

beforeAll(async () => {
  t = await createTestDb();
  topicId = await makeTopic(t.db, await makeDomain(t.db));
  reviewer = await makeUser(t.db, "reviewer");
  admin = await makeUser(t.db, "administrator");
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("malformed ids and bodies", () => {
  it("returns 404 for non-uuid ids on every [id] route", async () => {
    signInAs(admin);
    for (const res of await Promise.all([
      getResource(req(""), bad),
      archive(req("", { method: "DELETE" }), bad),
      getTopic(req(""), bad),
      verifyResource(req("", { method: "PUT", json: { result: "pass" } }), bad),
      verifyProject(req("", { method: "PUT", json: { result: "pass" } }), bad),
      review(req("", { method: "PUT", json: { decision: "approve" } }), bad),
      resolveReport(req("", { method: "PUT", json: { status: "reviewed" } }), bad),
      report(req("", { json: { reason: "broken" } }), bad),
      changeRole(req("", { method: "PUT", json: { role: "reviewer" } }), bad),
    ]))
      expect(res.status).toBe(404);
  });

  it("returns 404 for unknown uuids", async () => {
    signInAs(admin);
    const id = ctx({ id: crypto.randomUUID() });
    expect((await archive(req("", { method: "DELETE" }), id)).status).toBe(404);
    expect(
      (await verifyProject(req("", { method: "PUT", json: { result: "pass" } }), id)).status,
    ).toBe(404);
    expect(
      (await resolveReport(req("", { method: "PUT", json: { status: "dismissed" } }), id)).status,
    ).toBe(404);
  });

  it("returns 422 for unparseable JSON", async () => {
    signInAs(admin);
    expect((await submit(garbage())).status).toBe(422);
    expect((await ai(garbage())).status).toBe(422);
    expect((await report(garbage(), ctx({ id: await makeResource(t.db) }))).status).toBe(422);
    expect((await review(garbage("PUT"), ctx({ id: crypto.randomUUID() }))).status).toBe(422);
  });
});

describe("review edge cases", () => {
  async function pending(over: Record<string, unknown> = {}) {
    signInAs(await makeUser(t.db));
    const res = await submit(
      req("", {
        json: {
          title: "T",
          url: `https://e.org/${crypto.randomUUID()}`,
          resource_type: "tutorial",
          skill_level: "beginner",
          free_access_status: "free",
          citation: "C",
          ...over,
        },
      }),
    );
    signInAs(reviewer);
    return (await res.json()).id as string;
  }
  const approve = (id: string, extra = {}) =>
    review(req("", { method: "PUT", json: { decision: "approve", ...extra } }), ctx({ id }));

  it("needs a topic to approve, and accepts one from the reviewer", async () => {
    const id = await pending();
    expect((await approve(id)).status).toBe(422);
    expect((await approve(id, { topic_id: crypto.randomUUID() })).status).toBe(422);
    expect((await approve(id, { topic_id: topicId })).status).toBe(200);
  });

  it("409 when the URL became a resource after submission", async () => {
    const url = `https://e.org/${crypto.randomUUID()}`;
    const id = await pending({ url, topic_id: topicId });
    await makeResource(t.db, { url });
    expect((await approve(id)).status).toBe(409);
  });
});

describe("report resolution on an archived resource", () => {
  it("keeps it archived when flag_resource is set", async () => {
    const rid = await makeResource(t.db);
    signOut();
    const { id } = await (
      await report(req("", { json: { reason: "unsafe" }, ip: "192.0.2.99" }), ctx({ id: rid }))
    ).json();
    await t.db.query(`update resources set status = 'archived' where id = $1`, [rid]);
    signInAs(reviewer);
    const res = await resolveReport(
      req("", { method: "PUT", json: { status: "reviewed", flag_resource: true } }),
      ctx({ id }),
    );
    expect((await res.json()).resource_status).toBe("archived");
  });
});

describe("sessions and page guards", () => {
  it("looks users up and resolves the session through the hook", async () => {
    expect(await lookupUser(crypto.randomUUID())).toBeNull();
    expect((await lookupUser(reviewer.supabaseUserId))?.role).toBe("reviewer");
    signInAs(reviewer);
    expect((await getSessionUser())?.id).toBe(reviewer.id);
  });

  it("redirects anonymous visitors and hides pages from low roles", async () => {
    signOut();
    await expect(requirePageRole("reviewer", "/admin")).rejects.toThrow(
      "REDIRECT /sign-in?next=%2Fadmin",
    );
    signInAs(await makeUser(t.db));
    await expect(requirePageRole("reviewer", "/admin")).rejects.toThrow("NOT_FOUND");
    signInAs(reviewer);
    expect((await requirePageRole("reviewer", "/admin")).id).toBe(reviewer.id);
  });

  it("fixture mode never switches on when a real database is configured", () => {
    vi.stubEnv("E2E_FIXTURES", "1");
    vi.stubEnv("DATABASE_URL", "postgres://real");
    expect(isFixtureMode()).toBe(false);
    vi.stubEnv("DATABASE_URL", "");
    expect(isFixtureMode()).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(isFixtureMode()).toBe(false);
    vi.unstubAllEnvs();
  });
});
