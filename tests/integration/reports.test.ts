import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { POST as report } from "@/app/api/resources/[id]/reports/route";
import { GET as listReports } from "@/app/api/reports/route";
import { PUT as resolve } from "@/app/api/reports/[id]/route";
import { setSessionResolver } from "@/lib/auth/session";
import { createTestDb, makeResource, makeUser, type TestDb } from "../helpers/db";
import { ctx, req, signInAs, signOut } from "../helpers/auth";

let t: TestDb;
let resourceId: string;
const send = (ip: string, json: unknown = { reason: "broken" }, id = resourceId) =>
  report(req(`/api/resources/${id}/reports`, { json, ip }), ctx({ id }));

beforeAll(async () => {
  t = await createTestDb();
  resourceId = await makeResource(t.db);
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("reports (T082)", () => {
  it("accepts anonymous reports and never stores the raw IP", async () => {
    signOut();
    const res = await send("203.0.113.7", { reason: "paywalled", details: "Now asks for a card" });
    expect(res.status).toBe(201);
    const [row] = await t.db.query<{ reporter: string | null; reporter_key_hash: string }>(
      `select reporter, reporter_key_hash from resource_reports`,
    );
    expect(row!.reporter).toBeNull();
    expect(row!.reporter_key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain("203.0.113.7");
  });

  it("422 for a bad reason, 404 for unpublished resources", async () => {
    expect((await send("198.51.100.1", { reason: "boring" })).status).toBe(422);
    const draft = await makeResource(t.db, { status: "draft" });
    expect((await send("198.51.100.1", { reason: "broken" }, draft)).status).toBe(404);
  });

  it("the 6th anonymous report within an hour gets 429 with Retry-After", async () => {
    signOut();
    for (let i = 0; i < 5; i++) expect((await send("192.0.2.50")).status).toBe(201);
    const res = await send("192.0.2.50");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await send("192.0.2.51")).status).toBe(201); // a different client is unaffected
  });

  it("signed-in users get 20 per hour", async () => {
    signInAs(await makeUser(t.db));
    for (let i = 0; i < 20; i++) expect((await send("192.0.2.60")).status).toBe(201);
    expect((await send("192.0.2.60")).status).toBe(429);
  });

  it("GET /api/reports needs reviewer and hides reporter identity", async () => {
    signInAs(await makeUser(t.db));
    expect((await listReports(req("/api/reports"))).status).toBe(403);
    signInAs(await makeUser(t.db, "reviewer"));
    const { reports } = await (await listReports(req("/api/reports"))).json();
    expect(reports.length).toBeGreaterThan(0);
    for (const r of reports) {
      expect(r).not.toHaveProperty("reporter");
      expect(r).not.toHaveProperty("reporter_key_hash");
      expect(typeof r.is_anonymous).toBe("boolean");
    }
  });

  it("PUT with flag_resource flags the resource and audits both changes", async () => {
    const reviewer = await makeUser(t.db, "reviewer");
    signInAs(reviewer);
    const [r] = await t.db.query<{ id: string }>(
      `select id from resource_reports where reason = 'paywalled'`,
    );
    const res = await resolve(
      req(`/api/reports/${r!.id}`, {
        method: "PUT",
        json: { status: "reviewed", flag_resource: true, notes: "Confirmed paywall" },
      }),
      ctx({ id: r!.id }),
    );
    expect(res.status).toBe(200);
    const [resource] = await t.db.query<{ status: string }>(
      `select status from resources where id = $1`,
      [resourceId],
    );
    expect(resource!.status).toBe("flagged");
    const actions = (
      await t.db.query<{ action: string }>(
        `select action from audit_logs where actor = $1 order by action`,
        [reviewer.id],
      )
    ).map((a) => a.action);
    expect(actions).toEqual(["report.resolve", "resource.flag"]);
  });
});
