import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getDomains } from "@/app/api/domains/route";
import { GET as getTopics } from "@/app/api/topics/route";
import { GET as getSubtopics } from "@/app/api/subtopics/route";
import { createTestDb, makeDomain, makeSubtopic, makeTopic, type TestDb } from "../helpers/db";
import { req } from "../helpers/auth";

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb({ seed: true });
});
afterAll(() => t.close());

describe("taxonomy endpoints (T033)", () => {
  it("GET /api/domains returns the 15 seeded domains in sort order", async () => {
    const res = await getDomains();
    expect(res.status).toBe(200);
    const { domains } = await res.json();
    expect(domains.length).toBeGreaterThanOrEqual(15);
    expect(domains[0].name).toBe("Web Application Security");
    expect(domains[0]).toHaveProperty("topic_count");
  });

  it("seed gives every domain at least one topic, with subtopics and prerequisites", async () => {
    const empty = await t.db.query<{ name: string }>(
      "select name from domains d where d.sort_order <= 15 and d.topic_count = 0",
    );
    expect(empty).toEqual([]);
    const [{ n }] = (await t.db.query<{ n: number }>("select count(*)::int n from subtopics")) as [
      { n: number },
    ];
    expect(n).toBeGreaterThanOrEqual(25);
    const [{ p }] = (await t.db.query<{ p: number }>(
      "select count(*)::int p from topic_prerequisites",
    )) as [{ p: number }];
    expect(p).toBeGreaterThan(0);
  });

  it("GET /api/topics lists a domain's topics; 422 without a valid domain_id", async () => {
    const d = await makeDomain(t.db, "Test Domain A", 99);
    await makeTopic(t.db, d, "Alpha");
    await makeTopic(t.db, d, "Beta");
    const ok = await getTopics(req(`/api/topics?domain_id=${d}`));
    const { topics } = await ok.json();
    expect(topics.map((x: { name: string }) => x.name)).toEqual(["Alpha", "Beta"]);
    expect((await getTopics(req("/api/topics"))).status).toBe(422);
    expect((await getTopics(req("/api/topics?domain_id=nope"))).status).toBe(422);
  });

  it("GET /api/subtopics returns subtopics with related_subtopic_ids", async () => {
    const d = await makeDomain(t.db, "Test Domain B", 100);
    const topic = await makeTopic(t.db, d, "XSS test");
    const a = await makeSubtopic(t.db, topic, "Reflected");
    const b = await makeSubtopic(t.db, topic, "Stored");
    const [lo, hi] = [a, b].sort();
    await t.db.query("insert into subtopic_relations values ($1, $2)", [lo, hi]);
    const { subtopics } = await (
      await getSubtopics(req(`/api/subtopics?topic_id=${topic}`))
    ).json();
    const reflected = subtopics.find((s: { name: string }) => s.name === "Reflected");
    expect(reflected.related_subtopic_ids).toEqual([b]);
    expect((await getSubtopics(req("/api/subtopics?topic_id=1"))).status).toBe(422);
  });
});
