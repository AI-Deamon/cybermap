import { handle, json, notFound } from "@/lib/api/respond";
import { getTopicDetail } from "@/lib/db/resources";
import { uuid } from "@/lib/validation/common";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/topics/{id} — topic deep link with prerequisites, subtopics, resources (FR-014). */
export const GET = handle(async (_request: Request, ctx: Ctx) => {
  const id = uuid.safeParse((await ctx.params).id);
  if (!id.success) return notFound();
  const detail = await getTopicDetail(id.data);
  return detail ? json(detail) : notFound("Topic not found");
});
