import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ai-query/route";
import { setAiTimeoutForTests } from "@/lib/ai/client";
import { NO_RESOURCE_ANSWER } from "@/lib/ai/prompt";
import { createTestDb, makeDomain, makeResource, makeTopic, type TestDb } from "../helpers/db";
import { req } from "../helpers/auth";

let t: TestDb;
let xssId: string;
let topicId: string;
beforeAll(async () => {
  t = await createTestDb();
  const d = await makeDomain(t.db, "Web", 1);
  topicId = await makeTopic(t.db, d, "Cross-site Scripting");
  xssId = await makeResource(t.db, { title: "XSS explained", topicIds: [topicId] });
  process.env.AI_API_KEY = "test-key";
});
afterAll(() => t.close());
afterEach(() => {
  vi.unstubAllGlobals();
  setAiTimeoutForTests(null);
});

let ipCounter = 0;
const ask = (body: unknown, ip = `198.51.100.${++ipCounter}`) =>
  POST(req("/api/ai-query", { json: body, ip }));
const modelReturns = (content: string) => {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

describe("POST /api/ai-query (T071)", () => {
  it("returns 422 for empty or whitespace-only queries", async () => {
    expect((await ask({ query_text: "" })).status).toBe(422);
    expect((await ask({ query_text: "   " })).status).toBe(422);
    expect((await ask({})).status).toBe(422);
  });

  it("answers with grounded links and sends fallback models and response_format", async () => {
    const fetchMock = modelReturns(
      JSON.stringify({
        answer: "XSS injects script. See https://evil.example",
        resource_ids: [xssId, crypto.randomUUID()],
      }),
    );
    const res = await ask({ query_text: "How does XSS work?", topic_context: topicId });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.linked_resource_ids).toEqual([xssId]);
    expect(body.response_text).not.toContain("evil.example");
    const sent = JSON.parse(
      (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    );
    expect(sent.models).toEqual(["meta/muse-ember-1.1:free", "google/gemma-4-31b-it:free"]);
    expect(sent.response_format.type).toBe("json_schema");
  });

  it("says no suitable resource without calling the model when nothing is retrieved", async () => {
    const fetchMock = modelReturns("{}");
    const body = await (await ask({ query_text: "quantum basket weaving" })).json();
    expect(body.response_text).toBe(NO_RESOURCE_ANSWER);
    expect(body.linked_resource_ids).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 assistant_unavailable on model error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 })),
    );
    const res = await ask({ query_text: "xss" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("assistant_unavailable");
  });

  it("returns 503 when the model does not answer in time", async () => {
    setAiTimeoutForTests(50);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_, reject) => {
            init.signal!.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      ),
    );
    expect((await ask({ query_text: "xss" })).status).toBe(503);
  });

  it("stores the query with only data-model AIQueryLog fields (no user identifiers)", async () => {
    const cols = await t.db.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'ai_query_log' order by ordinal_position",
    );
    expect(cols.map((c) => c.column_name)).toEqual([
      "id",
      "query_text",
      "response_text",
      "linked_resource_ids",
      "topic_context",
      "timestamp",
    ]);
    const rows = await t.db.query<{ query_text: string }>(
      "select query_text from ai_query_log where query_text = 'How does XSS work?'",
    );
    expect(rows).toHaveLength(1);
  });

  it("limits one client to 10 questions a minute", async () => {
    modelReturns(JSON.stringify({ answer: "ok", resource_ids: [] }));
    for (let i = 0; i < 10; i++)
      expect((await ask({ query_text: "xss" }, "192.0.2.200")).status).toBe(200);
    const res = await ask({ query_text: "xss" }, "192.0.2.200");
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
  });
});
