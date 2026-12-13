import { z } from "zod";
import { handle, json } from "@/lib/api/respond";
import { listTopics } from "@/lib/db/taxonomy";
import { parseQuery, uuid } from "@/lib/validation/common";

const Query = z.object({ domain_id: uuid });

/** GET /api/topics?domain_id= — tier 2 of 3 (FR-001). */
export const GET = handle(async (request: Request) => {
  const { domain_id } = parseQuery(Query, request.url);
  return json({ topics: await listTopics(domain_id) });
});
