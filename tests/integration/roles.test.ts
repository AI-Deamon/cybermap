import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { PUT } from "@/app/api/admin/users/[id]/role/route";
import { setSessionResolver } from "@/lib/auth/session";
import { createTestDb, makeUser, type TestDb } from "../helpers/db";
import { ctx, req, signInAs } from "../helpers/auth";

let t: TestDb;
const change = (id: string, json: unknown) => PUT(req("", { method: "PUT", json }), ctx({ id }));
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

describe("PUT /api/admin/users/{id}/role (T087)", () => {
  it("is administrator only", async () => {
    const target = await makeUser(t.db);
    signInAs(await makeUser(t.db, "maintainer"));
    expect((await change(target.id, { role: "reviewer" })).status).toBe(403);
  });

  it("changes a role and audits it; 422 for an invalid role; 404 for unknown users", async () => {
    const admin = await makeUser(t.db, "administrator");
    const target = await makeUser(t.db);
    signInAs(admin);
    expect((await change(target.id, { role: "overlord" })).status).toBe(422);
    expect((await change(crypto.randomUUID(), { role: "reviewer" })).status).toBe(404);
    const res = await change(target.id, { role: "reviewer", reason: "Helpful contributor" });
    expect(await res.json()).toEqual({ id: target.id, role: "reviewer" });
    const [a] = await t.db.query<{ before: unknown; after: unknown }>(
      `select before, after from audit_logs where action = 'role.change' and target_id = $1`,
      [target.id],
    );
    expect(a).toEqual({ before: { role: "community_member" }, after: { role: "reviewer" } });
  });

  it("409 when removing the last administrator", async () => {
    const t2 = await createTestDb();
    try {
      const only = await makeUser(t2.db, "administrator");
      signInAs(only);
      expect((await change(only.id, { role: "maintainer" })).status).toBe(409);
      const second = await makeUser(t2.db, "administrator");
      expect((await change(second.id, { role: "maintainer" })).status).toBe(200);
    } finally {
      await t2.close();
      (await import("@/lib/db")).setDb(t.db);
    }
  });
});
