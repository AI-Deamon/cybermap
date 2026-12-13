import type { Db } from "@/lib/db/types";

export const REVERIFY_AFTER_DAYS = 92;

export interface DueItem {
  kind: "resource" | "contribution_project";
  id: string;
  title: string;
  url: string;
  status: string;
  last_verified: string | null;
}

/** Items whose last maintainer verification is more than 92 days old (FR-010, SC-005). They stay public. */
export async function listReverificationDue(db: Db): Promise<DueItem[]> {
  return db.query<DueItem>(
    `select * from (
       select 'resource' as kind, id, title, url, status, last_verified::text as last_verified
         from resources where status in ('published', 'flagged')
          and (last_verified is null or last_verified < current_date - $1::int)
       union all
       select 'contribution_project', id, name, repo_url, status, last_verified::text
         from contribution_projects where status in ('published', 'flagged')
          and (last_verified is null or last_verified < current_date - $1::int)
     ) due order by last_verified asc nulls first, title`,
    [REVERIFY_AFTER_DAYS],
  );
}
