import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET } from "@/app/api/cron/daily/route";
import { runLinkCheck } from "@/lib/jobs/link-check";
import { listReverificationDue } from "@/lib/jobs/reverification-due";
import { createTestDb, makeProject, makeResource, type TestDb } from "../helpers/db";
import { req } from "../helpers/auth";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  process.env.CRON_SECRET = "s3cret";
  process.env.LINK_CHECK_BUDGET_MS = "1"; // the route itself only needs to run; link checks are tested below
});
afterAll(() => t.close());

describe("GET /api/cron/daily (T086)", () => {
  it("401 without the right bearer token", async () => {
    expect((await GET(req("/api/cron/daily"))).status).toBe(401);
    expect(
      (await GET(req("/api/cron/daily", { headers: { authorization: "Bearer wrong" } }))).status,
    ).toBe(401);
  });

  it("purges AI logs older than 90 days, keeps newer ones, and writes a job.daily_run audit row", async () => {
    await t.db.query(`insert into ai_query_log (query_text, response_text, timestamp) values
      ('old', 'x', now() - interval '91 days'), ('recent', 'x', now() - interval '89 days')`);
    const res = await GET(req("/api/cron/daily", { headers: { authorization: "Bearer s3cret" } }));
    expect(res.status).toBe(200);
    const summary = await res.json();
    expect(summary.purged).toBe(1);
    expect(
      (await t.db.query<{ query_text: string }>(`select query_text from ai_query_log`)).map(
        (r) => r.query_text,
      ),
    ).toEqual(["recent"]);
    const [audit] = await t.db.query<{
      actor: string | null;
      target_type: string;
      after: { purged: number };
    }>(`select actor, target_type, after from audit_logs where action = 'job.daily_run'`);
    expect(audit).toMatchObject({ actor: null, target_type: "job", after: { purged: 1 } });
  });
});

describe("link check runner and reverification list", () => {
  it("counts checks, flags on the 3rd failure, and covers projects", async () => {
    const bad = await makeResource(t.db, { url: "https://bad.example/x" });
    await makeResource(t.db, { url: "https://good.example/x" });
    const project = await makeProject(t.db);
    await t.db.query(
      `update contribution_projects set repo_url = 'https://bad.example/repo' where id = $1`,
      [project],
    );
    const fetcher = async (url: string) => ({
      ok: !url.includes("bad.example"),
      status: url.includes("bad") ? 404 : 200,
    });

    let last = { checked: 0, failed: 0, flagged: 0, remaining: true };
    for (let i = 0; i < 3; i++) last = await runLinkCheck(t.db, { budgetMs: 10_000, fetcher });
    expect(last).toMatchObject({ checked: 3, failed: 2, flagged: 2, remaining: false });
    const [r] = await t.db.query<{ status: string; consecutive_check_failures: number }>(
      `select status, consecutive_check_failures from resources where id = $1`,
      [bad],
    );
    expect(r).toEqual({ status: "flagged", consecutive_check_failures: 3 });
    expect(
      await t.db.query(
        `select 1 from audit_logs where action = 'resource.flag' and actor is null and target_id = $1`,
        [bad],
      ),
    ).toHaveLength(1);
    expect(
      await t.db.query(
        `select 1 from verification_history where resource_id = $1 and source = 'automated'`,
        [bad],
      ),
    ).toHaveLength(3);
  });

  it("stops at the time budget; unreached items go first next run", async () => {
    for (let i = 0; i < 3; i++) await makeResource(t.db);
    let clock = 0;
    const fetcher = async () => {
      clock += 100;
      return { ok: true, status: 200 };
    };
    const s = await runLinkCheck(t.db, {
      budgetMs: 150,
      concurrency: 1,
      fetcher,
      now: () => clock,
    });
    expect(s.checked).toBeLessThan(3);
    expect(s.remaining).toBe(true);
  });

  it("lists items last verified more than 92 days ago", async () => {
    const stale = await makeResource(t.db, {
      lastVerified: new Date(Date.now() - 93 * 864e5).toISOString().slice(0, 10),
    });
    const fresh = await makeResource(t.db, {
      lastVerified: new Date(Date.now() - 91 * 864e5).toISOString().slice(0, 10),
    });
    const due = (await listReverificationDue(t.db)).map((d) => d.id);
    expect(due).toContain(stale);
    expect(due).not.toContain(fresh);
  });
});
