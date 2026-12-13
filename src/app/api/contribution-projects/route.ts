import { z } from "zod";
import { handle, json } from "@/lib/api/respond";
import { listPublishedProjects } from "@/lib/db/contribution-projects";
import { parseQuery } from "@/lib/validation/common";
import { DIFFICULTIES } from "@/types/database";

const Query = z.object({ difficulty: z.enum(DIFFICULTIES).optional() });

/** GET /api/contribution-projects — curated beginner-friendly projects (FR-003). */
export const GET = handle(async (request: Request) => {
  const { difficulty } = parseQuery(Query, request.url);
  return json({ contribution_projects: await listPublishedProjects(difficulty) });
});
