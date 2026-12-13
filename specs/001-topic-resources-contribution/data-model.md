# Data Model: Topic Resources Contribution Map

## Core Entities

The map is exactly three tiers — Domain → Topic → Subtopic (Subtopic and "weakness" are the same thing). There is no fourth tier and no nesting within a tier.

### Domain
A top-level cybersecurity category. Maps to Q8 15 initial domains. Domains are flat: a domain never has a parent domain.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Domain name (e.g., Web Security, Network Security) |
| description | TEXT | Brief description of scope |
| topic_count | INTEGER | Count of child topics |
| sort_order | INTEGER | Display order on the map |

Seeded with the 15 domains listed in research.md ("Proposed 15 Domains").

### Topic
A subcategory within a domain.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Topic name (e.g., Cross-site Scripting) |
| domain_id | UUID | FK → Domain |
| description | TEXT | Brief description |
| subtopic_count | INTEGER | Count of direct subtopics |
| resource_count | INTEGER | Count of published resources (maintained by trigger on resource_topics and resources.status) |

### Topic Prerequisite
Directed "learn this first" link between topics (spec: Topic → prerequisites).

| Field | Type | Description |
|-------|------|-------------|
| topic_id | UUID | FK → Topic |
| prerequisite_topic_id | UUID | FK → Topic; must differ from topic_id |

### Subtopic/Weakness
A specific concept within a topic.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Subtopic name (e.g., Reflected XSS) |
| topic_id | UUID | FK → Topic |
| description | TEXT | Brief explanation |
| example_payload | TEXT | Example vulnerable code snippet (rendered as escaped text only) |

### Subtopic Relation
Undirected "related weakness" link between subtopics (spec: Subtopic → related weaknesses). Stored once with `subtopic_a_id < subtopic_b_id`.

| Field | Type | Description |
|-------|------|-------------|
| subtopic_a_id | UUID | FK → Subtopic |
| subtopic_b_id | UUID | FK → Subtopic |

### Resource
A free learning resource; every published resource has complete metadata. A resource is stored once and linked to one or more topics through `resource_topics`.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| title | TEXT | Resource title |
| url | TEXT | Canonical URL |
| description | TEXT | Brief description |
| learning_outcome | TEXT | What the learner can expect to understand |
| resource_type | TEXT | e.g., tutorial, blog, repo, lab, tool, writeup. Open-source tools are resources with `tool`; there is no separate Tool entity |
| skill_level | TEXT | e.g., beginner, intermediate, advanced |
| access_requirements | TEXT | e.g., none, free-registration, institution-affiliation |
| free_access_status | TEXT | free, free-with-registration, free-with-limitations, paid, unknown. Only the first three may be published (see Indexes & Constraints) |
| status | TEXT | Publication state: draft, published, flagged, archived. Only `published` is publicly visible |
| last_verified | DATE | Date of last manual verification |
| verifier | UUID | FK → users who last verified |
| last_checked | TIMESTAMP | Timestamp of last automated availability check (nullable) |
| last_check_result | TEXT | Result of last automated check: pass, fail (nullable). `fail` drives the FR-006 warning |
| consecutive_check_failures | INTEGER | Reset to 0 on pass; at 3 the resource moves to `flagged` (FR-017) |
| search_vector | TSVECTOR | Generated from title, description, learning_outcome (FR-013, AI retrieval) |
| citation | TEXT | Attribution/citation text |
| created_at | TIMESTAMP | Record creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

### Resource Topic
Join table giving the many-to-many relationship between resources and topics. A resource appears under every topic it is linked to without being duplicated in the catalog.

| Field | Type | Description |
|-------|------|-------------|
| resource_id | UUID | FK → Resource |
| topic_id | UUID | FK → Topic |
| is_primary | BOOLEAN | Marks the topic shown as the resource's home topic |

### Contribution Project
An open-source cybersecurity project that accepts beginner contributions. Curated in-platform and verified like a resource; never fetched live from a code-hosting API at request time.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Project name |
| description | TEXT | Short description of the project |
| repo_url | TEXT | Canonical repository URL |
| difficulty | TEXT | Contribution difficulty label: beginner, intermediate, advanced |
| language | TEXT | Primary language or stack (nullable) |
| contribution_guide_url | TEXT | Link to CONTRIBUTING or good-first-issue list (nullable) |
| status | TEXT | Publication state: draft, published, flagged, archived |
| last_verified | DATE | Date of last manual verification |
| verifier | UUID | FK → users who last verified |
| last_checked | TIMESTAMP | Last automated availability check (nullable) |
| last_check_result | TEXT | pass, fail (nullable) |
| consecutive_check_failures | INTEGER | Same 3-strike rule as resources |
| created_at | TIMESTAMP | Record creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

### Submission
A community-submitted resource awaiting maintainer review.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| submitter | UUID | FK → users who submitted |
| title | TEXT | Resource title from submission |
| url | TEXT | Resource URL from submission |
| description | TEXT | Description from submission |
| resource_type | TEXT | Inferred or explicit from submission |
| skill_level | TEXT | From submission |
| access_requirements | TEXT | From submission |
| free_access_status | TEXT | Claimed status from submission; approval refused when paid or unknown |
| citation | TEXT | Attribution text from the submitter; required; copied to Resource.citation on approval |
| domain_id | UUID | FK → Domain (if identified) |
| topic_id | UUID | FK → Topic (if identified) |
| status | TEXT | pending, approved, rejected |
| review_notes | TEXT | Maintainer feedback. Required (non-empty) when status = rejected; visible to the submitter (FR-024) |
| submitted_at | TIMESTAMP | Submission timestamp |
| reviewed_at | TIMESTAMP | Review timestamp (nullable) |

A submission is created only by a signed-in user (FR-007); `submitter` is NOT NULL. Rejected submissions are retained, never deleted (FR-024). A submission names at most one suggested topic. Approval creates the resource in `draft`, writes one `resource_topics` row for that topic, copies Submission.citation to Resource.citation, appends a manual Verification Record with the approver as verifier, sets Resource.last_verified and Resource.verifier, and then moves the resource to `published` — all in one transaction. Linking further topics is done by a reviewed seed migration in Phase 1; an in-app editor is Phase 2.

### Verification Record
Audit trail for verification of resources and contribution projects — manual reverification at least every 92 days (FR-010) and every scheduled automated availability check. Exactly one of `resource_id` and `contribution_project_id` is set.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| resource_id | UUID | FK → Resources (nullable) |
| contribution_project_id | UUID | FK → Contribution Projects (nullable) |
| source | TEXT | manual or automated |
| verifier | UUID | FK → users; null for automated checks |
| verified_at | TIMESTAMP | Verification timestamp |
| result | TEXT | pass, fail, needs_update |
| notes | TEXT | Details of verification outcome (HTTP status for automated checks) |
| created_at | TIMESTAMP | Record creation timestamp |

Records are append-only and survive archival of their resource, so a removed resource keeps its history.

### Resource Report
A visitor report that a resource is broken, unsafe, or misleading (FR-011). Anonymous reports are allowed, so there is no required user reference.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| resource_id | UUID | FK → Resources |
| reason | TEXT | broken, unsafe, misleading, paywalled, other. `paywalled` is how FR-018 cases reach a maintainer |
| details | TEXT | Optional free text (length-capped) |
| reporter | UUID | FK → users; null for anonymous reports |
| reporter_key_hash | TEXT | Salted hash of the client IP, used only for rate limiting; null when signed in. Raw IPs are never stored |
| status | TEXT | open, reviewed, dismissed |
| created_at | TIMESTAMP | Report timestamp |

### AI Query Log
Tracking assistant queries for continuous improvement (Q15). Stored anonymously: no user identifier, session ID, or IP address is kept (FR-022).

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| query_text | TEXT | User's plain-language question |
| response_text | TEXT | Assistant's grounded explanation |
| linked_resource_ids | UUID[] | Resource IDs referenced in response |
| topic_context | TEXT | Topic the user was viewing |
| timestamp | TIMESTAMP | Query timestamp; rows are deleted 90 days after this value by a scheduled purge job (FR-022) |

### Audit Log
One row per maintainer or administrator state change (constitution: Transparency & Auditability).

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| actor | UUID | FK → users; null for scheduled jobs |
| action | TEXT | e.g., job.daily_run (after = run summary), submission.approve, submission.reject, resource.verify, resource.flag, resource.archive, report.resolve, role.change, project.verify |
| target_type | TEXT | resource, contribution_project, submission, report, user, job |
| target_id | UUID | ID of the changed record; null for `job` rows |
| before | JSONB | Changed fields before (nullable) |
| after | JSONB | Changed fields after (nullable) |
| reason | TEXT | Optional reason or notes |
| created_at | TIMESTAMP | When it happened |

Append-only: no UPDATE or DELETE grants for any role.

### Role
User role assignment for RBAC (Q14).

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| name | TEXT | Role name: community_member, reviewer, maintainer, administrator. Anonymous visitors have no account and use Supabase's built-in `anon` database role |
| permissions | JSONB | Set of permission codes |
| is_system | BOOLEAN | Whether role is system-defined |

Role capabilities: reviewer approves or rejects submissions and resolves reports; maintainer additionally verifies, flags and archives; administrator additionally changes roles. Higher roles include all lower capabilities.

### Permission
Granular permission code for server-side authorization.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| code | TEXT | Unique permission identifier |
| description | TEXT | Human-readable description |

### User
Auth-identified user from Supabase Auth (Q14).

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| supabase_user_id | TEXT | Supabase internal user ID |
| github_username | TEXT | GitHub handle |
| role_id | UUID | FK → Roles |
| created_at | TIMESTAMP | Account creation |

## Indexes & Constraints

- UNIQUE on resources.url
- UNIQUE on contribution_projects.repo_url
- UNIQUE on submissions.url + status = 'approved' (prevent duplicate approved URLs)
- PRIMARY KEY on resource_topics (resource_id, topic_id); at most one row per resource with is_primary = true
- CHECK: verification_history has exactly one of resource_id, contribution_project_id; topic_prerequisites.topic_id <> prerequisite_topic_id; subtopic_relations.subtopic_a_id < subtopic_b_id
- GIN index on resources.search_vector, and on generated tsvectors for domains, topics and subtopics names (FR-013)
- Index on audit_logs (target_type, target_id) and audit_logs.created_at
- CHECK: resources.status = 'published' only when resources.free_access_status ∈ (free, free-with-registration, free-with-limitations) (FR-008, SC-006)
- CHECK constraints: resources.status and contribution_projects.status ∈ (draft, published, flagged, archived); verification_history.source ∈ (manual, automated)
- FK constraints: resource_topics.resource_id → resources.id, resource_topics.topic_id → topics.id
- FK constraints: topics.domain_id → domains.id, subtopics.topic_id → topics.id (no self-referential parent on domains — the hierarchy is exactly three tiers)
- FK constraints: submissions.domain_id → domains.id, submissions.topic_id → topics.id
- RLS policies on all privileged tables per Q14; public read policies on resources and contribution_projects restricted to status = 'published'
- Index on resource_topics.topic_id for topic-based resource lookups
- Index on resources.status for public-browse filtering
- Index on resources.last_verified and contribution_projects.last_verified for the 92-day reverification-due query
- Index on resources.last_checked and contribution_projects.last_checked for selecting the next batch of automated availability checks
- Index on contribution_projects.status + difficulty for the contribution list
- Index on submissions.status for pending review queue
- CHECK: submissions.review_notes is non-empty when status = 'rejected'; submissions.submitter NOT NULL
- Index on ai_query_log.timestamp for the 90-day purge
- Index on resource_reports (reporter_key_hash, created_at) for anonymous rate limiting; index on resource_reports.status for the maintainer queue
- RLS: resource_reports insertable by anon role (via the rate-limited API route only); readable by reviewers and above. submissions readable by the submitter (own rows, including review_notes) and by reviewers and above
