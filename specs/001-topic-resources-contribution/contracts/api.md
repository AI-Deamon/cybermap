# Contracts: Topic Resources Contribution Map

## API Endpoints

### GET /api/resources

Retrieve published resources (FR-002). Each carries `last_verified` and `verifier` (FR-009). Only resources with `status: "published"` are returned to the public; unpublished states are visible to maintainers only.

**Request**: None (public)

**Query params**: `topic_id`, `skill_level`, `resource_type`, `access_requirements`, `free_access_status`

**Response 200**: an empty `resources` array is a normal result for a topic with no published resources; the UI renders the empty state with a submit link (FR-020). A topic with no resources is not an error.
```json
{
  "resources": [
    {
      "id": "uuid",
      "title": "...",
      "url": "...",
      "description": "...",
      "learning_outcome": "...",
      "resource_type": "...",
      "skill_level": "...",
      "access_requirements": "...",
      "free_access_status": "...",
      "status": "published",
      "last_verified": "YYYY-MM-DD",
      "verifier": "uuid",
      "last_checked": "ISO-8601",
      "last_check_result": "pass" ,
      "topics": [ { "topic_id": "uuid", "domain_id": "uuid", "is_primary": true } ],
      "citation": "..."
    }
  ]
}
```

A resource carries every topic it is linked to in `topics`; it is never duplicated per topic. The link warning in FR-006 is shown when `last_check_result` is `fail`; it is rendered from that stored value, never from a check performed during the request. A resource with 3 consecutive failures is already `flagged` and not returned.

### GET /api/resources/{id}

One published resource, for the deep-link page `/resources/{id}` (FR-014). Same shape as a list item. 404 if the resource does not exist or is not published (maintainers see any state).

### GET /api/search

Global type-ahead search (FR-013). Public. Covers domains, topics, subtopics and published resources; tools are resources with `resource_type: "tool"`.

**Query params**: `q` (min 2 chars after trim), `limit` (default 10, max 25)

**Response 200**:
```json
{
  "results": [
    { "kind": "domain" | "topic" | "subtopic" | "resource", "id": "uuid", "title": "...", "snippet": "...", "url": "/topics/uuid" }
  ]
}
```

**Errors**: 422 when `q` is shorter than 2 characters. Target: <500ms.

### GET /api/domains

List top-level cybersecurity domains (FR-001, tier 1 of 3). Domains are flat — there is no parent domain.

**Response 200**:
```json
{
  "domains": [ { id, name, description, topic_count } ]
}
```

### GET /api/topics

List topics within a domain (tier 2 of 3).

**Query params**: `domain_id`

**Response 200**:
```json
{
  "topics": [ { id, name, domain_id, subtopic_count, resource_count } ]
}
```

### GET /api/topics/{id}

One topic for the deep-link page `/topics/{id}` (FR-014), with its domain, subtopics (each with related subtopic IDs), prerequisite topics and published resources. An empty `resources` array is a normal result (FR-020).

**Response 200**:
```json
{
  "topic": { "id": "uuid", "name": "...", "description": "...", "domain": { "id": "uuid", "name": "..." } },
  "prerequisites": [ { "id": "uuid", "name": "..." } ],
  "subtopics": [ { "id": "uuid", "name": "...", "related_subtopic_ids": ["uuid"] } ],
  "resources": [ ]
}
```

### GET /api/subtopics

List subtopics (equivalently, weaknesses) within a topic — the third and deepest tier.

**Query params**: `topic_id`

**Response 200**:
```json
{
  "subtopics": [ { id, name, topic_id, description } ]
}
```

### GET /api/contribution-projects

List published open-source contribution opportunities. Served from the catalog; no external code-hosting API is called at request time.

**Query params**: `difficulty`

**Response 200**:
```json
{
  "contribution_projects": [
    {
      "id": "uuid",
      "name": "...",
      "description": "...",
      "repo_url": "...",
      "difficulty": "beginner",
      "language": "...",
      "contribution_guide_url": "...",
      "status": "published",
      "last_verified": "YYYY-MM-DD"
    }
  ]
}
```

### GET /api/submissions

Auth required. Reviewers and above see all submissions (default: pending queue). A community member sees only their own submissions, including `status` and `review_notes` (FR-024).

**Query params**: `status`

**Response 200**:
```json
{
  "submissions": [ { id, submitter, title, url, status, review_notes, submitted_at } ]
}
```

### POST /api/submissions

Submit a new resource for review. **Requires sign-in** (FR-007); unauthenticated requests get 401 and nothing is stored.

**Request body**:
```json
{
  "title": "...",
  "url": "...",
  "description": "...",
  "resource_type": "...",
  "skill_level": "...",
  "access_requirements": "...",
  "free_access_status": "...",
  "citation": "attribution text (required)",
  "domain_id": "uuid",
  "topic_id": "uuid"
}
```

**Response 201**:
```json
{
  "id": "uuid",
  "status": "pending",
  "review_queue_position": "N"
}
```

**Errors**: 401 not signed in; 409 URL already exists as a resource or approved submission; 422 validation failure.

### PUT /api/submissions/{id}/review

Reviewer or above. Approves or rejects a pending submission. Approval creates and publishes the resource as described in the data model, including a manual verification record with the approver as verifier and `last_verified`/`verifier` set (FR-009). Approval returns 422 if the submission's `free_access_status` is `paid` or `unknown`. Rejection keeps the submission and requires notes (FR-024).

**Request body**:
```json
{ "decision": "approve" | "reject", "review_notes": "required when decision is reject" }
```

**Response 200**: `{ "id": "...", "status": "approved" | "rejected", "reviewed_at": "..." }`

**Errors**: 403 insufficient role; 422 reject without `review_notes`.

### POST /api/resources/{id}/reports

Report a broken, unsafe, or misleading resource. **No sign-in required** (FR-011); anonymous callers are rate-limited per hashed client key.

**Request body**:
```json
{ "reason": "broken" | "unsafe" | "misleading" | "paywalled" | "other", "details": "optional, max 1000 chars" }
```

**Response 201**: `{ "id": "uuid", "status": "open" }`

**Errors**: 404 resource not published; 422 validation failure; 429 rate limit exceeded, with a `Retry-After` header. Default limit: 5 anonymous reports per hour per client key (tunable by config; signed-in users get 20).

### GET /api/reports

Reviewer or above. Lists resource reports, default `status=open`, oldest first.

**Query params**: `status`, `resource_id`

**Response 200**: `{ "reports": [ { "id", "resource_id", "reason", "details", "status", "created_at", "is_anonymous" } ] }`. Reporter identity and key hash are never returned.

### PUT /api/reports/{id}

Reviewer or above. Resolves a report.

**Request body**: `{ "status": "reviewed" | "dismissed", "notes": "optional", "flag_resource": false }`

Setting `flag_resource: true` moves the resource to `flagged` (used for confirmed paywalls, FR-018, and unsafe content). Writes an audit log row.

### PUT /api/admin/users/{id}/role

Administrator only. Changes a user's role.

**Request body**: `{ "role": "community_member" | "reviewer" | "maintainer" | "administrator", "reason": "optional" }`

**Response 200**: `{ "id": "uuid", "role": "..." }`

**Errors**: 403 not an administrator; 404 unknown user; 409 would remove the last administrator; 422 invalid role. Writes a `role.change` audit row.

### PUT /api/resources/{id}/verify

Maintainer or above. Record a maintainer verification. A `pass` publishes the resource; `fail` or `needs_update` moves it to `flagged`. Every call appends a `verification_history` row with `source: "manual"`.

**Request body**:
```json
{
  "result": "pass" | "fail" | "needs_update",
  "notes": "optional"
}
```

**Response 200**:
```json
{ "resource_id": "...", "result": "...", "status": "published", "updated_at": "..." }
```

### PUT /api/contribution-projects/{id}/verify

Same as resource verification, for contribution projects (FR-003). Appends a `verification_history` row with `contribution_project_id` set.

### GET /api/cron/daily

Called once a day by Vercel Cron. Vercel Cron always sends GET, and it adds `Authorization: Bearer $CRON_SECRET` automatically when that environment variable is set. Requires that header; anything else returns 401. It runs these steps in order, each one time-boxed:
1. Link check: oldest `last_checked` first, for published resources and projects, through the SSRF-safe fetcher, at most 10 at a time, within a time budget (default 50s). Items not reached stay oldest and go first on the next run. A failure increments `consecutive_check_failures` and sets `last_check_result: "fail"`. At 3 failures the item becomes `flagged`. A pass resets the counter.
2. Reverification-due list: items whose `last_verified` is more than 92 days old are shown as due in the dashboard. They stay public (FR-010).
3. Purge of `ai_query_log` rows older than 90 days (FR-022).

**Response 200**: `{ "checked": n, "failed": n, "flagged": n, "purged": n, "duration_ms": n }`. The same summary is logged and shown in the dashboard.

Every maintainer write endpoint above (review, verify, report resolution, archive) writes one `audit_logs` row.

### DELETE /api/resources/{id}

Remove a resource from publication. Archives the record — sets `status: "archived"` and keeps its verification history — rather than deleting the row (FR-019).

**Response 204**.

### POST /api/ai-query

Get AI assistant response for a query. Public. The request is stored anonymously (FR-022).

**Request**: `{ "query_text": "...", "topic_context": "optional topic id" }`

`query_text` must be non-empty after trimming. The client blocks empty queries before sending (FR-021); the server enforces it too and returns 422.

Retrieval: Postgres full-text search over published resources (top 8), sent to the model as quoted data. The model is asked for JSON `{ "answer": "...", "resource_ids": ["uuid"] }` via `response_format`. The response links only resources whose IDs were retrieved; any other URL in the model output is removed.

**Errors**: 422 empty or whitespace-only query; 503 `{ "error": "assistant_unavailable" }` when the model API errors or does not answer within 10 seconds (FR-023). The server enforces the 10-second timeout; the client shows "Assistant unavailable" with a link to catalog search on 503 or on its own matching timeout. No other endpoint depends on the assistant (FR-015).

**Response 200**:
```json
{
  "query_text": "...",
  "response_text": "...",
  "linked_resource_ids": [...],
  "topic_context": "...",
  "timestamp": "..."
}
```

## Data Models (SQL)

- **users** (supabase_user_id PK, github_username, role_id FK, created_at)
- **roles** (id PK, name, permissions JSONB, is_system BOOLEAN)
- **domains** (id PK, name, description, topic_count, sort_order) — flat; no parent domain
- **topics** (id PK, name, domain_id FK → domains.id, subtopic_count, resource_count)
- **topic_prerequisites** (topic_id FK, prerequisite_topic_id FK, PK both)
- **subtopics** (id PK, name, topic_id FK → topics.id, description, example_payload)
- **subtopic_relations** (subtopic_a_id FK, subtopic_b_id FK, PK both, a < b)
- **resources** (id PK, title, url, description, learning_outcome, resource_type, skill_level, access_requirements, free_access_status, status, last_verified, verifier, last_checked, last_check_result, consecutive_check_failures, search_vector, citation, created_at, updated_at)
- **resource_topics** (resource_id FK → resources.id, topic_id FK → topics.id, is_primary BOOLEAN, PK (resource_id, topic_id))
- **contribution_projects** (id PK, name, description, repo_url, difficulty, language, contribution_guide_url, status, last_verified, verifier FK → users.id, last_checked, last_check_result, consecutive_check_failures, created_at, updated_at)
- **submissions** (id PK, submitter FK → users.id, title, url, description, resource_type, skill_level, access_requirements, free_access_status, domain_id FK, topic_id FK, status, review_notes, submitted_at, reviewed_at)
- **verification_history** (id PK, resource_id FK nullable, contribution_project_id FK nullable, exactly one set, source, verifier FK → users.id nullable, verified_at, result, notes, created_at)
- **resource_reports** (id PK, resource_id FK → resources.id, reason, details, reporter FK → users.id nullable, reporter_key_hash nullable, status, created_at)
- **discovery_records**: Phase 2, not created in the MVP
- **ai_query_log** (id PK, query_text, response_text, linked_resource_ids UUID[], topic_context, timestamp) — no user column; purged after 90 days
- **audit_logs** (id PK, actor FK → users.id nullable, action, target_type, target_id, before JSONB, after JSONB, reason, created_at) — append-only
