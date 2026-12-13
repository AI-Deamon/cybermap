import type { APIRequestContext } from "@playwright/test";

/** Find a topic's id via the search API. */
export async function topicId(request: APIRequestContext, name: string): Promise<string> {
  const res = await request.get(`/api/search?q=${encodeURIComponent(name)}&limit=25`);
  const { results } = (await res.json()) as {
    results: { kind: string; id: string; title: string }[];
  };
  const hit = results.find((r) => r.kind === "topic" && r.title === name);
  if (!hit) throw new Error(`topic not found: ${name}`);
  return hit.id;
}

export const FIXTURE_USERS = {
  member: "00000000-0000-4000-8000-000000000001",
  reviewer: "00000000-0000-4000-8000-000000000002",
  maintainer: "00000000-0000-4000-8000-000000000003",
  admin: "00000000-0000-4000-8000-000000000004",
} as const;
