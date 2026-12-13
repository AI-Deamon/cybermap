import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { GET as listResources } from "@/app/api/resources/route";
import { GET as getResource } from "@/app/api/resources/[id]/route";
import { GET as getTopic } from "@/app/api/topics/[id]/route";
import { GET as searchRoute } from "@/app/api/search/route";
import { toPrefixQuery } from "@/lib/db/search";
import { setSessionResolver } from "@/lib/auth/session";
import {
  createTestDb,
  makeDomain,
  makeResource,
  makeSubtopic,
  makeTopic,
  makeUser,
  type TestDb,
} from "../helpers/db";
import { ctx, req, signInAs } from "../helpers/auth";

let t: TestDb;
let topicA: string;
let topicB: string;
let emptyTopic: string;
let shared: string;
let draft: string;

beforeAll(async () => {
  t = await createTestDb({ seed: true });
  const d = await makeDomain(t.db, "Resource Test Domain", 50);
  topicA = await makeTopic(t.db, d, "Topic A");
  topicB = await makeTopic(t.db, d, "Topic B");
  emptyTopic = await makeTopic(t.db, d, "Empty Topic");
  await makeSubtopic(t.db, topicA, "Sub A1");
  shared = await makeResource(t.db, {
    title: "Shared guide",
    topicIds: [topicA, topicB],
    skillLevel: "beginner",
  });
  await makeResource(t.db, {
    title: "Advanced lab",
    topicIds: [topicA],
    skillLevel: "advanced",
    resourceType: "lab",
  });
  await makeResource(t.db, {
    title: "Packet sniffer tool",
    topicIds: [topicB],
    resourceType: "tool",
    freeAccessStatus: "free-with-registration",
    accessRequirements: "free-registration",
  });
  draft = await makeResource(t.db, { title: "Draft thing", topicIds: [topicA], status: "draft" });
  await makeResource(t.db, { title: "Flagged thing", topicIds: [topicA], status: "flagged" });
});
afterAll(() => t.close());
afterEach(() => setSessionResolver(null));

const list = async (qs: string) =>
  (await (await listResources(req(`/api/resources${qs}`))).json()).resources as {
    title: string;
    topics: unknown[];
  }[];

describe("GET /api/resources (T044)", () => {
  it("returns only published resources", async () => {
    const titles = (await list(`?topic_id=${topicA}`)).map((r) => r.title);
    expect(titles).toEqual(["Shared guide", "Advanced lab"]);
  });

  it("lists a multi-topic resource once with all its topics", async () => {
    const all = await list("");
    const rows = all.filter((r) => r.title === "Shared guide");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.topics).toHaveLength(2);
  });

  it("applies every FR-005 filter", async () => {
    expect((await list(`?topic_id=${topicA}&skill_level=advanced`)).map((r) => r.title)).toEqual([
      "Advanced lab",
    ]);
    expect((await list(`?resource_type=tool`)).map((r) => r.title)).toEqual([
      "Packet sniffer tool",
    ]);
    expect((await list(`?access_requirements=free-registration`)).map((r) => r.title)).toEqual([
      "Packet sniffer tool",
    ]);
    expect((await list(`?free_access_status=free-with-registration`)).map((r) => r.title)).toEqual([
      "Packet sniffer tool",
    ]);
    expect((await listResources(req("/api/resources?skill_level=expert"))).status).toBe(422);
  });

  it("returns 200 with an empty list for a topic with no resources (FR-020)", async () => {
    const res = await listResources(req(`/api/resources?topic_id=${emptyTopic}`));
    expect(res.status).toBe(200);
    expect((await res.json()).resources).toEqual([]);
  });
});

describe("deep links (T045)", () => {
  it("GET /api/resources/{id} returns published, 404 for unpublished or bad ids", async () => {
    expect((await getResource(req(""), ctx({ id: shared }))).status).toBe(200);
    expect((await getResource(req(""), ctx({ id: draft }))).status).toBe(404);
    expect((await getResource(req(""), ctx({ id: "nope" }))).status).toBe(404);
  });

  it("lets reviewers open unpublished resources", async () => {
    signInAs(await makeUser(t.db, "reviewer"));
    expect((await getResource(req(""), ctx({ id: draft }))).status).toBe(200);
  });

  it("GET /api/topics/{id} includes domain, prerequisites, subtopics and resources", async () => {
    await t.db.query("insert into topic_prerequisites values ($1, $2)", [topicA, topicB]);
    const body = await (await getTopic(req(""), ctx({ id: topicA }))).json();
    expect(body.topic.domain.name).toBe("Resource Test Domain");
    expect(body.prerequisites.map((p: { name: string }) => p.name)).toEqual(["Topic B"]);
    expect(body.subtopics).toHaveLength(1);
    expect(body.resources).toHaveLength(2);
    expect((await getTopic(req(""), ctx({ id: crypto.randomUUID() }))).status).toBe(404);
  });
});

describe("GET /api/search (T046)", () => {
  const find = async (q: string) => {
    const res = await searchRoute(req(`/api/search?q=${encodeURIComponent(q)}`));
    return {
      status: res.status,
      results:
        res.status === 200 ? ((await res.json()).results as { kind: string; title: string }[]) : [],
    };
  };

  it("rejects queries shorter than 2 characters", async () => {
    expect((await find("x")).status).toBe(422);
  });

  it("finds the XSS topic from 'xs' and covers every result kind", async () => {
    const { results } = await find("xs");
    expect(results.some((r) => r.kind === "topic" && r.title === "Cross-site Scripting")).toBe(
      true,
    );
    expect((await find("network")).results.some((r) => r.kind === "domain")).toBe(true);
    expect((await find("reflected")).results.some((r) => r.kind === "subtopic")).toBe(true);
    expect((await find("packet sniff")).results.some((r) => r.kind === "resource")).toBe(true);
  });

  it("excludes unpublished resources and finds tools", async () => {
    expect((await find("draft thing")).results).toEqual([]);
    const tool = (await find("sniffer")).results.find((r) => r.kind === "resource");
    expect(tool?.title).toBe("Packet sniffer tool");
  });

  it("answers within 500ms on seed data", async () => {
    const start = performance.now();
    await find("security");
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("strips tsquery syntax from user input", () => {
    expect(toPrefixQuery("a & b | !c")).toBe("a:* & b:* & c:*");
    expect(toPrefixQuery("':*()")).toBeNull();
  });
});
