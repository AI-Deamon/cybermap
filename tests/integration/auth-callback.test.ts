import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { completeSignIn, safeNextPath } from "@/lib/auth/callback";
import { createTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(() => t.close());

const roleOf = async (sid: string) =>
  (
    await t.db.query<{ name: string }>(
      "select r.name from users u join roles r on r.id = u.role_id where supabase_user_id = $1",
      [sid],
    )
  )[0]?.name;

describe("sign-in callback (T031)", () => {
  it("creates a community_member on first sign-in and redirects to next", async () => {
    const sid = crypto.randomUUID();
    const target = await completeSignIn(
      new URL("http://x/auth/callback?code=abc&next=/submit"),
      async () => ({
        id: sid,
        githubUsername: "alice",
      }),
    );
    expect(target).toBe("/submit");
    expect(await roleOf(sid)).toBe("community_member");
  });

  it("keeps an existing role on later sign-ins", async () => {
    const sid = crypto.randomUUID();
    const exchange = async () => ({ id: sid, githubUsername: "bob" });
    await completeSignIn(new URL("http://x/auth/callback?code=1"), exchange);
    await t.db.query(
      "update users set role_id = (select id from roles where name = 'maintainer') where supabase_user_id = $1",
      [sid],
    );
    await completeSignIn(new URL("http://x/auth/callback?code=2"), exchange);
    expect(await roleOf(sid)).toBe("maintainer");
  });

  it("redirects to /sign-in with an error for a missing or invalid code", async () => {
    expect(await completeSignIn(new URL("http://x/auth/callback"), async () => null)).toMatch(
      /^\/sign-in\?error=auth_failed/,
    );
    expect(
      await completeSignIn(new URL("http://x/auth/callback?code=bad"), async () => {
        throw new Error("invalid grant");
      }),
    ).toMatch(/^\/sign-in\?error=auth_failed/);
  });

  it("never redirects off-site", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/topics/1")).toBe("/topics/1");
  });
});
