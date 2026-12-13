import type { ContributionProjectRow, Difficulty } from "@/types/database";
import { getDb } from "./index";

/** Published contribution projects (FR-003). Served from the catalog, never a live API. */
export async function listPublishedProjects(
  difficulty?: Difficulty,
): Promise<ContributionProjectRow[]> {
  const db = await getDb();
  return db.query<ContributionProjectRow>(
    `select id, name, description, repo_url, difficulty, language, contribution_guide_url, status,
            last_verified::text as last_verified
       from contribution_projects
      where status = 'published' and ($1::text is null or difficulty = $1)
      order by case difficulty when 'beginner' then 1 when 'intermediate' then 2 else 3 end, name`,
    [difficulty ?? null],
  );
}
