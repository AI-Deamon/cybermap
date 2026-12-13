import { z } from "zod";
import { handle, json } from "@/lib/api/respond";
import { listSubtopics } from "@/lib/db/taxonomy";
import { parseQuery, uuid } from "@/lib/validation/common";

const Query = z.object({ topic_id: uuid });

/** GET /api/subtopics?topic_id= — tier 3 of 3 (subtopics, a.k.a. weaknesses). */
export const GET = handle(async (request: Request) => {
  const { topic_id } = parseQuery(Query, request.url);
  return json({ subtopics: await listSubtopics(topic_id) });
});
