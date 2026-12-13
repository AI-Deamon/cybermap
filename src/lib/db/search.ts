import { getDb } from "./index";

export interface SearchResult {
  kind: "domain" | "topic" | "subtopic" | "resource";
  id: string;
  title: string;
  snippet: string;
  url: string;
}

/**
 * Turns free text into a safe prefix tsquery: "cross si" → "cross:* & si:*".
 * Only letters and digits survive, so user input can never inject tsquery syntax.
 */
export function toPrefixQuery(q: string): string | null {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length === 0) return null;
  return words
    .slice(0, 8)
    .map((w) => `${w}:*`)
    .join(" & ");
}

/** Global type-ahead search (FR-013). Tools are resources with resource_type = 'tool'. */
export async function search(q: string, limit: number): Promise<SearchResult[]> {
  const tsq = toPrefixQuery(q);
  if (!tsq) return [];
  const db = await getDb();
  return db.query<SearchResult>(
    `with q as (select to_tsquery('english', $1) as query)
     select kind, id, title, snippet, url from (
       select 'domain' as kind, d.id, d.name as title, left(d.description, 140) as snippet,
              '/map' as url, ts_rank(d.name_tsv, q.query) + 0.3 as rank
         from domains d, q where d.name_tsv @@ q.query
       union all
       select 'topic', t.id, t.name, left(t.description, 140), '/topics/' || t.id,
              ts_rank(t.name_tsv, q.query) + 0.2
         from topics t, q where t.name_tsv @@ q.query
       union all
       select 'subtopic', s.id, s.name, left(s.description, 140), '/topics/' || s.topic_id,
              ts_rank(s.name_tsv, q.query) + 0.1
         from subtopics s, q where s.name_tsv @@ q.query
       union all
       select 'resource', r.id, r.title,
              left(case when r.resource_type = 'tool' then 'Tool · ' else '' end || r.description, 140),
              '/resources/' || r.id, ts_rank(r.search_vector, q.query)
         from resources r, q where r.status = 'published' and r.search_vector @@ q.query
     ) hits
     order by rank desc, title
     limit $2`,
    [tsq, limit],
  );
}
