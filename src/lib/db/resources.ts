import type { ResourceRow, SubtopicRow } from "@/types/database";
import type { ResourceFilters } from "@/lib/validation/resources";
import { getDb } from "./index";
import { listSubtopics } from "./taxonomy";

// Columns returned for a resource, with its topics aggregated (never duplicated per topic).
const RESOURCE_COLUMNS = `
  r.id, r.title, r.url, r.description, r.learning_outcome, r.resource_type, r.skill_level,
  r.access_requirements, r.free_access_status, r.status, r.last_verified::text as last_verified,
  r.verifier, r.last_checked, r.last_check_result, r.citation,
  coalesce((
    select json_agg(json_build_object('topic_id', t.id, 'domain_id', t.domain_id, 'is_primary', rt.is_primary)
                    order by rt.is_primary desc, t.name)
      from resource_topics rt join topics t on t.id = rt.topic_id
     where rt.resource_id = r.id), '[]'::json) as topics`;

/** Published resources matching the FR-005 filters (FR-002, FR-016). */
export async function listPublishedResources(f: ResourceFilters): Promise<ResourceRow[]> {
  const db = await getDb();
  const where = ["r.status = 'published'"];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (f.topic_id)
    add(
      "exists (select 1 from resource_topics x where x.resource_id = r.id and x.topic_id = ?)",
      f.topic_id,
    );
  if (f.skill_level) add("r.skill_level = ?", f.skill_level);
  if (f.resource_type) add("r.resource_type = ?", f.resource_type);
  if (f.access_requirements) add("r.access_requirements = ?", f.access_requirements);
  if (f.free_access_status) add("r.free_access_status = ?", f.free_access_status);
  return db.query<ResourceRow>(
    `select ${RESOURCE_COLUMNS} from resources r where ${where.join(" and ")}
      order by case r.skill_level when 'beginner' then 1 when 'intermediate' then 2 else 3 end, r.title`,
    params,
  );
}

/** One resource. Unpublished resources are visible only when includeUnpublished is set. */
export async function getResource(
  id: string,
  includeUnpublished = false,
): Promise<ResourceRow | null> {
  const db = await getDb();
  const [row] = await db.query<ResourceRow>(
    `select ${RESOURCE_COLUMNS} from resources r where r.id = $1 ${includeUnpublished ? "" : "and r.status = 'published'"}`,
    [id],
  );
  return row ?? null;
}

export interface TopicDetail {
  topic: { id: string; name: string; description: string; domain: { id: string; name: string } };
  prerequisites: { id: string; name: string }[];
  subtopics: SubtopicRow[];
  resources: ResourceRow[];
}

/** Everything the topic page needs (FR-014). An empty resources list is normal (FR-020). */
export async function getTopicDetail(
  id: string,
  filters: Omit<ResourceFilters, "topic_id"> = {},
): Promise<TopicDetail | null> {
  const db = await getDb();
  const [topic] = await db.query<{
    id: string;
    name: string;
    description: string;
    domain_id: string;
    domain_name: string;
  }>(
    `select t.id, t.name, t.description, d.id as domain_id, d.name as domain_name
       from topics t join domains d on d.id = t.domain_id where t.id = $1`,
    [id],
  );
  if (!topic) return null;
  const [prerequisites, subtopics, resources] = await Promise.all([
    db.query<{ id: string; name: string }>(
      `select p.id, p.name from topic_prerequisites tp join topics p on p.id = tp.prerequisite_topic_id
        where tp.topic_id = $1 order by p.name`,
      [id],
    ),
    listSubtopics(id),
    listPublishedResources({ ...filters, topic_id: id }),
  ]);
  return {
    topic: {
      id: topic.id,
      name: topic.name,
      description: topic.description,
      domain: { id: topic.domain_id, name: topic.domain_name },
    },
    prerequisites,
    subtopics,
    resources,
  };
}
