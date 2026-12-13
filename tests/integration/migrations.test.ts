import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createTestDb,
  makeDomain,
  makeResource,
  makeTopic,
  makeUser,
  type TestDb,
} from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(() => t.close());

describe("migrations", () => {
  it("seeds exactly the four system roles", async () => {
    const rows = await t.db.query<{ name: string }>("select name from roles order by rank");
    expect(rows.map((r) => r.name)).toEqual([
      "community_member",
      "reviewer",
      "maintainer",
      "administrator",
    ]);
  });

  it("refuses to publish a paid or unknown resource (SC-006)", async () => {
    await expect(
      makeResource(t.db, { freeAccessStatus: "paid", status: "published" }),
    ).rejects.toThrow(/resources_publish_free_only/);
    await expect(
      makeResource(t.db, { freeAccessStatus: "unknown", status: "published" }),
    ).rejects.toThrow();
    await expect(
      makeResource(t.db, { freeAccessStatus: "paid", status: "draft" }),
    ).resolves.toBeTruthy();
  });

  it("keeps Topic.resource_count equal to published linked resources", async () => {
    const d = await makeDomain(t.db);
    const topic = await makeTopic(t.db, d);
    const r1 = await makeResource(t.db, { topicIds: [topic] });
    await makeResource(t.db, { topicIds: [topic], status: "draft" });
    const count = async () =>
      (
        await t.db.query<{ c: number }>("select resource_count c from topics where id = $1", [
          topic,
        ])
      )[0]!.c;
    expect(await count()).toBe(1);
    await t.db.query("update resources set status = 'flagged' where id = $1", [r1]);
    expect(await count()).toBe(0);
    const [dom] = await t.db.query<{ topic_count: number }>(
      "select topic_count from domains where id = $1",
      [d],
    );
    expect(dom!.topic_count).toBe(1);
  });

  it("requires review notes on rejection (FR-024)", async () => {
    const u = await makeUser(t.db);
    const insert = (status: string, notes: string | null) =>
      t.db.query(
        `insert into submissions (submitter, title, url, resource_type, skill_level, free_access_status, citation, status, review_notes)
         values ($1, 'T', 'https://x.example/a', 'tutorial', 'beginner', 'free', 'Author', $2, $3)`,
        [u.id, status, notes],
      );
    await expect(insert("rejected", null)).rejects.toThrow(/submissions_reject_needs_notes/);
    await expect(insert("rejected", "Duplicate of an existing resource")).resolves.toBeDefined();
  });

  it("makes verification history and audit logs append-only", async () => {
    const r = await makeResource(t.db);
    await t.db.query(
      `insert into verification_history (resource_id, source, result) values ($1, 'automated', 'pass')`,
      [r],
    );
    await expect(t.db.query("delete from verification_history")).rejects.toThrow(/append-only/);
    await t.db.query(
      `insert into audit_logs (action, target_type) values ('job.daily_run', 'job')`,
    );
    await expect(t.db.query("update audit_logs set reason = 'x'")).rejects.toThrow(/append-only/);
  });

  it("enforces the three-tier taxonomy constraints", async () => {
    const d = await makeDomain(t.db);
    const a = await makeTopic(t.db, d);
    await expect(
      t.db.query("insert into topic_prerequisites values ($1, $1)", [a]),
    ).rejects.toThrow();
  });
});
