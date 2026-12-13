import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asRole,
  createTestDb,
  makeProject,
  makeResource,
  makeUser,
  type TestDb,
} from "../helpers/db";

let t: TestDb;
let member: Awaited<ReturnType<typeof makeUser>>;
let other: Awaited<ReturnType<typeof makeUser>>;
let reviewer: Awaited<ReturnType<typeof makeUser>>;

beforeAll(async () => {
  t = await createTestDb();
  member = await makeUser(t.db);
  other = await makeUser(t.db);
  reviewer = await makeUser(t.db, "reviewer");
  for (const status of ["published", "draft", "flagged", "archived"] as const) {
    await makeResource(t.db, { status, title: `r-${status}` });
    await makeProject(t.db, { status, name: `p-${status}` });
  }
  for (const u of [member, other]) {
    await t.db.query(
      `insert into submissions (submitter, title, url, resource_type, skill_level, free_access_status, citation)
       values ($1::uuid, 'mine', 'https://x.example/' || $1::text, 'tutorial', 'beginner', 'free', 'Author')`,
      [u.id],
    );
  }
  const [r] = await t.db.query<{ id: string }>("select id from resources limit 1");
  await t.db.query(
    "insert into resource_reports (resource_id, reason, reporter_key_hash) values ($1, 'broken', 'h')",
    [r!.id],
  );
  await t.db.query("insert into audit_logs (action, target_type) values ('job.daily_run', 'job')");
  await t.db.query("insert into ai_query_log (query_text, response_text) values ('q', 'a')");
});
afterAll(() => t.close());

describe("RLS (T032)", () => {
  it("anon reads only published resources and projects", async () => {
    const res = await asRole<{ title: string }>(t.pg, "anon", null, "select title from resources");
    expect(res.map((r) => r.title)).toEqual(["r-published"]);
    const proj = await asRole<{ name: string }>(
      t.pg,
      "anon",
      null,
      "select name from contribution_projects",
    );
    expect(proj.map((r) => r.name)).toEqual(["p-published"]);
  });

  it("anon cannot read submissions, reports, audit logs, AI logs or users", async () => {
    for (const table of [
      "submissions",
      "resource_reports",
      "audit_logs",
      "ai_query_log",
      "users",
      "verification_history",
    ]) {
      expect(await asRole(t.pg, "anon", null, `select * from ${table}`)).toHaveLength(0);
    }
  });

  it("anon cannot write anything directly", async () => {
    await expect(
      asRole(t.pg, "anon", null, "insert into domains (name) values ('hack')"),
    ).rejects.toThrow();
    await expect(
      asRole(t.pg, "anon", null, "update resources set status = 'published'"),
    ).resolves.toBeDefined();
    const still = await t.db.query<{ c: number }>(
      "select count(*)::int c from resources where status = 'published'",
    );
    expect(still[0]!.c).toBe(1);
  });

  it("a submitter reads only their own submissions", async () => {
    const rows = await asRole<{ submitter: string }>(
      t.pg,
      "authenticated",
      member.supabaseUserId,
      "select submitter from submissions",
    );
    expect(rows.map((r) => r.submitter)).toEqual([member.id]);
  });

  it("reviewers read all submissions, reports and audit logs but never AI logs", async () => {
    const as = (sql: string) => asRole(t.pg, "authenticated", reviewer.supabaseUserId, sql);
    expect(await as("select * from submissions")).toHaveLength(2);
    expect(await as("select * from resource_reports")).toHaveLength(1);
    expect(await as("select * from audit_logs")).toHaveLength(1);
    expect(await as("select * from resources")).toHaveLength(4);
    expect(await as("select * from ai_query_log")).toHaveLength(0);
  });
});
