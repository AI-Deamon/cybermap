import type { ModelAnswer } from "./client";
import type { RetrievedResource } from "./retrieve";

export interface GroundedAnswer {
  response_text: string;
  linked_resource_ids: string[];
  resources: { id: string; title: string; url: string }[];
}

const MARKDOWN_LINK = /\[([^\]]*)\]\((?:[^)\s]*)\)/g;
const BARE_URL = /\b(?:https?:\/\/|www\.)[^\s<>()]+/gi;

/** Removes every link from model text: markdown links keep their label, bare URLs are dropped. */
export function stripUrls(text: string): string {
  return text
    .replace(MARKDOWN_LINK, "$1")
    .replace(BARE_URL, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Keeps only resource ids that were actually retrieved (in the model's order, deduplicated),
 * so the assistant can never link anything outside the published catalog.
 */
export function ground(answer: ModelAnswer, retrieved: RetrievedResource[]): GroundedAnswer {
  const byId = new Map(retrieved.map((r) => [r.id, r]));
  const ids = [...new Set(answer.resource_ids)].filter((id) => byId.has(id));
  return {
    response_text: stripUrls(answer.answer),
    linked_resource_ids: ids,
    resources: ids.map((id) => {
      const r = byId.get(id)!;
      return { id: r.id, title: r.title, url: r.url };
    }),
  };
}
