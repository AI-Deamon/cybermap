import { getDb } from "@/lib/db";

export interface RetrievedResource {
  id: string;
  title: string;
  url: string;
  description: string;
  learning_outcome: string;
  resource_type: string;
  skill_level: string;
}

/** "How does XSS work?" → "how:* | does:* | xss:* | work:*" (letters/digits only). */
export function toOrQuery(q: string): string | null {
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 2);
  if (words.length === 0) return null;
  return [...new Set(words)]
    .slice(0, 12)
    .map((w) => `${w}:*`)
    .join(" | ");
}

/**
 * Top 8 published resources for a question (FR-004, FR-016). A resource matches on its own
 * text or through a topic/subtopic whose name matches; the current topic gets a boost.
 */
export async function retrieve(
  question: string,
  topicContext?: string | null,
  limit = 8,
): Promise<RetrievedResource[]> {
  const tsq = toOrQuery(question);
  if (!tsq) return [];
  const db = await getDb();
  return db.query<RetrievedResource>(
    `with q as (select to_tsquery('english', $1) as query),
     topic_hits as (
       select t.id as topic_id, ts_rank(t.name_tsv, q.query) as rank from topics t, q where t.name_tsv @@ q.query
       union all
       select s.topic_id, ts_rank(s.name_tsv, q.query) * 0.8 from subtopics s, q where s.name_tsv @@ q.query
     ),
     scored as (
       select r.id,
              ts_rank(r.search_vector, q.query)
              + coalesce((select max(th.rank) from topic_hits th join resource_topics rt on rt.topic_id = th.topic_id
                           where rt.resource_id = r.id), 0)
              + case when $2::uuid is not null and exists (
                  select 1 from resource_topics rt where rt.resource_id = r.id and rt.topic_id = $2::uuid) then 0.2 else 0 end
              as score
         from resources r, q
        where r.status = 'published'
          and (r.search_vector @@ q.query
               or exists (select 1 from topic_hits th join resource_topics rt on rt.topic_id = th.topic_id
                           where rt.resource_id = r.id))
     )
     select r.id, r.title, r.url, r.description, r.learning_outcome, r.resource_type, r.skill_level
       from scored s join resources r on r.id = s.id
      order by s.score desc, r.title
      limit $3`,
    [tsq, topicContext ?? null, limit],
  );
}
