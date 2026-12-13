import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/contribution-projects/route";
import { createTestDb, makeProject, type TestDb } from "../helpers/db";
import { req } from "../helpers/auth";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  await makeProject(t.db, { name: "Easy one", difficulty: "beginner" });
  await makeProject(t.db, { name: "Hard one", difficulty: "advanced" });
  await makeProject(t.db, { name: "Hidden", status: "draft" });
  await makeProject(t.db, { name: "Flagged", status: "flagged" });
});
afterAll(() => t.close());

describe("GET /api/contribution-projects (T062)", () => {
  it("returns only published projects, beginner first", async () => {
    const { contribution_projects } = await (await GET(req("/api/contribution-projects"))).json();
    expect(contribution_projects.map((p: { name: string }) => p.name)).toEqual([
      "Easy one",
      "Hard one",
    ]);
    expect(contribution_projects[0]).toMatchObject({
      difficulty: "beginner",
      repo_url: expect.stringMatching(/^https:/),
    });
  });

  it("filters by difficulty and rejects unknown values", async () => {
    const { contribution_projects } = await (
      await GET(req("/api/contribution-projects?difficulty=advanced"))
    ).json();
    expect(contribution_projects.map((p: { name: string }) => p.name)).toEqual(["Hard one"]);
    expect((await GET(req("/api/contribution-projects?difficulty=expert"))).status).toBe(422);
  });

  it("never calls an external service", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    await GET(req("/api/contribution-projects"));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
