// Row types for the CyberMap schema (supabase/migrations). Hand-maintained to match the
// migrations; regenerate with `supabase gen types typescript` when the CLI is available.

export const RESOURCE_TYPES = [
  "tutorial",
  "documentation",
  "blog",
  "research",
  "writeup",
  "advisory",
  "ctf",
  "lab",
  "vulnerable-app",
  "tool",
  "repo",
  "video",
  "learning-path",
] as const;
export const SKILL_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const ACCESS_REQUIREMENTS = [
  "none",
  "free-registration",
  "institution-affiliation",
] as const;
export const FREE_ACCESS_STATUSES = [
  "free",
  "free-with-registration",
  "free-with-limitations",
  "paid",
  "unknown",
] as const;
/** Values that may be published (FR-008, SC-006). */
export const PUBLISHABLE_ACCESS = [
  "free",
  "free-with-registration",
  "free-with-limitations",
] as const;
export const PUBLICATION_STATES = ["draft", "published", "flagged", "archived"] as const;
export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export const REPORT_REASONS = ["broken", "unsafe", "misleading", "paywalled", "other"] as const;
export const ROLE_NAMES = ["community_member", "reviewer", "maintainer", "administrator"] as const;

export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type SkillLevel = (typeof SKILL_LEVELS)[number];
export type AccessRequirement = (typeof ACCESS_REQUIREMENTS)[number];
export type FreeAccessStatus = (typeof FREE_ACCESS_STATUSES)[number];
export type PublicationState = (typeof PUBLICATION_STATES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type ReportReason = (typeof REPORT_REASONS)[number];
export type RoleName = (typeof ROLE_NAMES)[number];

export interface DomainRow {
  id: string;
  name: string;
  description: string;
  topic_count: number;
  sort_order: number;
}

export interface TopicRow {
  id: string;
  name: string;
  domain_id: string;
  description: string;
  subtopic_count: number;
  resource_count: number;
}

export interface SubtopicRow {
  id: string;
  name: string;
  topic_id: string;
  description: string;
  related_subtopic_ids: string[];
}

export interface ResourceTopicRef {
  topic_id: string;
  domain_id: string;
  is_primary: boolean;
}

export interface ResourceRow {
  id: string;
  title: string;
  url: string;
  description: string;
  learning_outcome: string;
  resource_type: ResourceType;
  skill_level: SkillLevel;
  access_requirements: AccessRequirement;
  free_access_status: FreeAccessStatus;
  status: PublicationState;
  last_verified: string | null;
  verifier: string | null;
  last_checked: string | null;
  last_check_result: "pass" | "fail" | null;
  citation: string;
  topics: ResourceTopicRef[];
}

export interface ContributionProjectRow {
  id: string;
  name: string;
  description: string;
  repo_url: string;
  difficulty: Difficulty;
  language: string | null;
  contribution_guide_url: string | null;
  status: PublicationState;
  last_verified: string | null;
}

export interface SubmissionRow {
  id: string;
  submitter: string;
  title: string;
  url: string;
  description: string;
  learning_outcome: string;
  resource_type: ResourceType;
  skill_level: SkillLevel;
  access_requirements: AccessRequirement;
  free_access_status: FreeAccessStatus;
  citation: string;
  domain_id: string | null;
  topic_id: string | null;
  status: "pending" | "approved" | "rejected";
  review_notes: string | null;
  reviewer: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}
