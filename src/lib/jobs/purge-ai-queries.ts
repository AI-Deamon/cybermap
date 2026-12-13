import type { Db } from "@/lib/db/types";

export const AI_LOG_RETENTION_DAYS = 90;

/** Deletes AI query logs older than 90 days (FR-022). Returns the number removed. */
export async function purgeAiQueries(db: Db): Promise<number> {
  const rows = await db.query<{ id: string }>(
    `delete from ai_query_log where timestamp < now() - make_interval(days => $1) returning id`,
    [AI_LOG_RETENTION_DAYS],
  );
  return rows.length;
}
