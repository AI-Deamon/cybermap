import { aiModels, getAiEnv } from "@/lib/env";

export class AiUnavailableError extends Error {
  constructor(
    public readonly reason: "timeout" | "error" | "not_configured",
    detail?: string,
  ) {
    super(detail ?? reason);
  }
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export interface ModelAnswer {
  answer: string;
  resource_ids: string[];
}

/** FR-023: the assistant gives up after 10 seconds. */
let timeoutMs = 10_000;
/** Test hook: shorten the timeout. */
export function setAiTimeoutForTests(ms: number | null) {
  timeoutMs = ms ?? 10_000;
}

const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    resource_ids: { type: "array", items: { type: "string" } },
  },
  required: ["answer", "resource_ids"],
  additionalProperties: false,
} as const;

/**
 * Calls an OpenAI-compatible chat API (OpenRouter by default). Sends the fallback model list
 * as OpenRouter's `models`, asks for JSON matching ANSWER_SCHEMA, and aborts after 10s.
 */
export async function askModel(messages: ChatMessage[]): Promise<ModelAnswer> {
  const env = getAiEnv();
  if (!env.AI_API_KEY) throw new AiUnavailableError("not_configured", "AI_API_KEY is not set");
  const [model, ...fallbacks] = aiModels(env);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${env.AI_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.AI_API_KEY}`,
        "x-title": "CyberMap",
      },
      body: JSON.stringify({
        model,
        ...(fallbacks.length ? { models: [model, ...fallbacks] } : {}),
        messages,
        temperature: 0.2,
        max_tokens: 700,
        reasoning: { effort: "low" },
        response_format: {
          type: "json_schema",
          json_schema: { name: "cybermap_answer", strict: true, schema: ANSWER_SCHEMA },
        },
      }),
    });
    if (!res.ok) throw new AiUnavailableError("error", `model API returned ${res.status}`);
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new AiUnavailableError("error", "empty model response");
    return parseAnswer(content);
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;
    if (controller.signal.aborted) throw new AiUnavailableError("timeout");
    throw new AiUnavailableError("error", err instanceof Error ? err.message : String(err));
  } finally {
    clearTimeout(timer);
  }
}

/** Accepts the JSON answer, tolerating a ```json fence some models add. */
export function parseAnswer(content: string): ModelAnswer {
  const text = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AiUnavailableError("error", "model did not return JSON");
  }
  const obj = parsed as Partial<ModelAnswer>;
  if (typeof obj.answer !== "string") throw new AiUnavailableError("error", "model answer missing");
  const ids = Array.isArray(obj.resource_ids)
    ? obj.resource_ids.filter((x): x is string => typeof x === "string")
    : [];
  return { answer: obj.answer, resource_ids: ids };
}
