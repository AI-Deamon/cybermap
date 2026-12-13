import { z } from "zod";
import { handle, json, serviceUnavailable, tooManyRequests } from "@/lib/api/respond";
import { AiUnavailableError, askModel } from "@/lib/ai/client";
import { ground } from "@/lib/ai/grounding";
import { NO_RESOURCE_ANSWER, buildMessages } from "@/lib/ai/prompt";
import { retrieve } from "@/lib/ai/retrieve";
import { getDb } from "@/lib/db";
import { log } from "@/lib/log";
import { clientIp, hashClientKey } from "@/lib/security/client-key";
import { createMemoryLimiter } from "@/lib/security/rate-limit";

const Body = z.object({
  query_text: z.string().trim().min(1, "Type a question first").max(1000),
  topic_context: z.string().uuid().nullish(),
});

const aiLimit = createMemoryLimiter(10, 60_000);

/** POST /api/ai-query — grounded assistant answer (FR-004, FR-016, FR-021–FR-023). */
export const POST = handle(async (request: Request) => {
  const limited = aiLimit(hashClientKey(clientIp(request)));
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const { query_text, topic_context } = Body.parse(await request.json().catch(() => ({})));
  const retrieved = await retrieve(query_text, topic_context);

  let response_text = NO_RESOURCE_ANSWER;
  let linked_resource_ids: string[] = [];
  let resources: { id: string; title: string; url: string }[] = [];
  if (retrieved.length > 0) {
    try {
      const grounded = ground(await askModel(buildMessages(query_text, retrieved)), retrieved);
      response_text = grounded.response_text || NO_RESOURCE_ANSWER;
      ({ linked_resource_ids, resources } = grounded);
    } catch (err) {
      if (err instanceof AiUnavailableError) {
        log("warn", "ai_unavailable", { reason: err.reason, detail: err.message });
        return serviceUnavailable("assistant_unavailable");
      }
      throw err;
    }
  }

  // FR-022: stored without any user, session or IP identifiers; purged after 90 days.
  const db = await getDb();
  const [row] = await db.query<{ timestamp: string }>(
    `insert into ai_query_log (query_text, response_text, linked_resource_ids, topic_context)
     values ($1, $2, $3::uuid[], $4) returning timestamp`,
    [query_text, response_text, linked_resource_ids, topic_context ?? null],
  );
  return json({
    query_text,
    response_text,
    linked_resource_ids,
    resources,
    topic_context: topic_context ?? null,
    timestamp: row!.timestamp,
  });
});
