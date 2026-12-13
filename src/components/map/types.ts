import type { DomainRow, SubtopicRow, TopicRow } from "@/types/database";

export type NodeKind = "domain" | "topic" | "subtopic";

export interface MapNode {
  kind: NodeKind;
  id: string;
  name: string;
  description: string;
  parentId: string | null;
}

export interface MapState {
  domains: DomainRow[];
  topicsByDomain: Record<string, TopicRow[]>;
  subtopicsByTopic: Record<string, SubtopicRow[]>;
  expandedDomain: string | null;
  expandedTopic: string | null;
  selected: MapNode | null;
}
