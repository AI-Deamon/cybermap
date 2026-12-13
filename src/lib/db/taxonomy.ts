import type { DomainRow, SubtopicRow, TopicRow } from "@/types/database";
import { getDb } from "./index";

export async function listDomains(): Promise<DomainRow[]> {
  const db = await getDb();
  return db.query<DomainRow>(
    `select id, name, description, topic_count, sort_order from domains order by sort_order, name`,
  );
}

export async function listTopics(domainId: string): Promise<TopicRow[]> {
  const db = await getDb();
  return db.query<TopicRow>(
    `select id, name, domain_id, description, subtopic_count, resource_count
       from topics where domain_id = $1 order by name`,
    [domainId],
  );
}

/** Subtopics of a topic, each with the IDs of its related subtopics (either direction). */
export async function listSubtopics(topicId: string): Promise<SubtopicRow[]> {
  const db = await getDb();
  return db.query<SubtopicRow>(
    `select s.id, s.name, s.topic_id, s.description,
            coalesce(array(
              select case when r.subtopic_a_id = s.id then r.subtopic_b_id else r.subtopic_a_id end
                from subtopic_relations r
               where r.subtopic_a_id = s.id or r.subtopic_b_id = s.id
               order by 1), '{}') as related_subtopic_ids
       from subtopics s where s.topic_id = $1 order by s.name`,
    [topicId],
  );
}
