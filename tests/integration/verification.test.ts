import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DELETE as archive } from "@/app/api/resources/[id]/route";
import { PUT as verifyResource } from "@/app/api/resources/[id]/verify/route";
import { PUT as verifyProject } from "@/app/api/contribution-projects/[id]/verify/route";
import { setSessionResolver } from "@/lib/auth/session";
import { createTestDb, makeProject, makeResource, makeUser, type TestDb } from "../helpers/db";
import { ctx, req, signInAs } from "../helpers/auth";

let t: TestDb;
let maintainer: Awaited<ReturnType<typeof makeUser>>;
const verify = (id: string, json: unknown) =>
  verifyResource(req("", { method: "PUT", json }), ctx({ id }));
const history = (id: string) =>
  t.db.query(
    `select result from verification_history where resource_id = $1 and source = 'manual'`,
    [id],
  );
const statusOf = async (id: string) =>
  (await t.db.query<{ status: string }>(`select status from resources where id = $1`, [id]))[0]!
    .status;

beforeAll(async () => {
  t = await createTestDb();
  maintainer = await makeUser(t.db, "maintainer");
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("verification and archive (T083)", () => {
  it("pass publishes; fail and needs_update flag; each call appends history", async () => {
    signInAs(maintainer);
    const id = await makeResource(t.db, { status: "draft", lastVerified: null });
    expect((await verify(id, { result: "pass" })).status).toBe(200);
    expect(await statusOf(id)).toBe("published");
    await verify(id, { result: "needs_update", notes: "Outdated" });
    expect(await statusOf(id)).toBe("flagged");
    await verify(id, { result: "fail" });
    expect(await statusOf(id)).toBe("flagged");
    expect(await history(id)).toHaveLength(3);
    expect(
      await t.db.query(
        `select 1 from audit_logs where action = 'resource.verify' and target_id = $1`,
        [id],
      ),
    ).toHaveLength(3);
  });

  it("refuses to publish paid or unknown resources, in the API and in the database (SC-006)", async () => {
    signInAs(maintainer);
    const id = await makeResource(t.db, { status: "draft", freeAccessStatus: "paid" });
    expect((await verify(id, { result: "pass" })).status).toBe(422);
    await expect(
      t.db.query(`update resources set status = 'published' where id = $1`, [id]),
    ).rejects.toThrow(/resources_publish_free_only/);
    const unknown = await makeResource(t.db, { status: "draft", freeAccessStatus: "unknown" });
    await expect(
      t.db.query(`update resources set status = 'published' where id = $1`, [unknown]),
    ).rejects.toThrow();
  });

  it("verifies contribution projects", async () => {
    signInAs(maintainer);
    const id = await makeProject(t.db, { status: "draft" });
    const res = await verifyProject(
      req("", { method: "PUT", json: { result: "pass" } }),
      ctx({ id }),
    );
    expect(await res.json()).toMatchObject({ contribution_project_id: id, status: "published" });
    expect(
      await t.db.query(`select 1 from verification_history where contribution_project_id = $1`, [
        id,
      ]),
    ).toHaveLength(1);
  });

  it("DELETE archives and keeps history (FR-019)", async () => {
    signInAs(maintainer);
    const id = await makeResource(t.db);
    await verify(id, { result: "pass" });
    expect((await archive(req("", { method: "DELETE" }), ctx({ id }))).status).toBe(204);
    expect(await statusOf(id)).toBe("archived");
    expect(await history(id)).toHaveLength(1);
    await expect(
      t.db.query(`delete from verification_history where resource_id = $1`, [id]),
    ).rejects.toThrow(/append-only/);
  });

  it("403 for reviewers and members", async () => {
    const id = await makeResource(t.db);
    for (const role of ["community_member", "reviewer"] as const) {
      signInAs(await makeUser(t.db, role));
      expect((await verify(id, { result: "pass" })).status).toBe(403);
      expect((await archive(req("", { method: "DELETE" }), ctx({ id }))).status).toBe(403);
    }
  });
});
