# Feature Specification: Topic Resources Contribution Map

**Feature Branch**: `001-topic-resources-contribution`

**Created**: 2026-11-20

**Status**: Clarified

**Input**: User description: "Phase 1 (MVP): Topic map + resource links + contribution opportunities list + basic AI assistant"

## Core Purpose *(mandatory)*

CyberMap is an open-source platform for maintaining a comprehensive, visual, and interconnected collection of free cybersecurity learning resources. Its primary purpose is to help cybersecurity enthusiasts understand concepts, discover appropriate learning materials, practice their skills, and identify what to learn next.

CyberMap organizes cybersecurity knowledge into an interactive map where each topic connects to relevant learning resources, practical exercises, tools, repositories, and related concepts. Resources include tutorials, documentation, blogs, research articles, vulnerability write-ups, security advisories, free CTFs, self-hostable vulnerable applications, practice labs, open-source security tools, GitHub repositories, educational projects, code examples, practical exercises, learning paths, and beginner-friendly open-source contribution opportunities.

Every resource is indexed with a clear explanation of what it teaches, what the learner can expect to understand after using it, and how it relates to other cybersecurity concepts. The platform grows incrementally—one topic at a time.

CyberMap is not a course platform, certification provider, or CTF hosting service. It is a knowledge and resource discovery platform connecting learners with existing free educational material.

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.

  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Browse the hierarchical cybersecurity topic map (Priority: P1)

A learner lands on the topic map page and sees an interactive visualization of cybersecurity domains. They can select a domain to drill down into its topics, then into the subtopics (also called weaknesses) within a topic.

**Why this priority**: The topic map is the core visual differentiator of CyberMap and delivers immediate value by giving learners an at-a-glance overview of the cybersecurity landscape.

**Independent Test**: The map renders with 15 top-level domains; selecting any domain shows its topics, and selecting a topic shows its subtopics. Can be fully tested by navigating to the map page and selecting one domain node.

**Acceptance Scenarios**:

1. **Given** the learner opens the topic map page, **When** the page loads, **Then** all 15 top-level cybersecurity domains appear as selectable nodes.
2. **Given** a domain is selected, **When** the learner expands it, **Then** its topics and subtopics appear as child nodes.

### User Story 2 - Browse resource links per topic (Priority: P2)

A learner selects a topic (a vulnerability class such as Cross-site Scripting) and sees a curated list of free learning resources for that topic.

**Why this priority**: Resource links turn the map into actionable learning content; without them the map is just a visualization without guidance.

**Independent Test**: Selecting a launch-seeded topic displays at least 3 free resource links; each link opens in a new tab without error. Selecting a topic with no published resources shows the empty-state message instead (FR-020).

**Acceptance Scenarios**:

1. **Given** a launch-seeded topic is selected, **When** resources are loaded, **Then** at least 3 free resource links appear for that topic.
2. **Given** a resource link is present, **When** the learner clicks it, **Then** the link opens in a new browser tab.

### User Story 3 - Browse contribution opportunities (Priority: P3)

A learner views a list of open-source cybersecurity projects that accept beginner contributions, with labels indicating contribution difficulty. The list is curated and maintained inside CyberMap, like any other catalog record.

**Why this priority**: Contribution opportunities connect learners directly to open-source work, which is the core mission of CyberMap.

**Independent Test**: The contribution list page shows at least 5 projects, each with a project name, short description, and a visible contribution difficulty label where applicable.

**Acceptance Scenarios**:

1. **Given** the learner opens the contribution opportunities page, **When** the page loads, **Then** at least 5 open-source cybersecurity projects are listed.
2. **Given** a project entry is visible, **When** the learner views it, **Then** the entry includes project name, short description, and contribution difficulty label.

### User Story 4 - Query the AI assistant for learning guidance (Priority: P3)

A learner asks a question about a cybersecurity concept and receives an explanation grounded in verified CyberMap resources, with direct resource links.

**Why this priority**: The AI assistant lowers the barrier to finding information, especially for learners who prefer asking over browsing.

**Independent Test**: Submitting a query like "How does XSS work?" returns a plain-language explanation plus at least one verified resource link.

**Acceptance Scenarios**:

1. **Given** the learner types a query into the assistant, **When** they submit it, **Then** the assistant returns a plain-language explanation and at least one relevant verified resource link.
2. **Given** the catalog does not contain suitable resources for the query, **When** it is submitted, **Then** the assistant states that no suitable resource exists rather than inventing a recommendation.

### Edge Cases

- A topic with no published resources stays visible on the map and shows a "no verified resources yet" message with a link to submit one (FR-007, FR-020).
- A broken or moved resource link is caught by the scheduled availability check. After one failed check the resource stays visible with a warning; after 3 consecutive failed checks it moves to the flagged state and leaves public view (FR-006, FR-017).
- A resource that becomes paid after publication is moved to the flagged state and leaves public view, so SC-006 continues to hold (FR-018).
- An empty or whitespace-only AI query is blocked in the client with an inline prompt and is never sent to the assistant (FR-021).
- If the AI assistant errors or does not respond within 10 seconds, its panel shows "Assistant unavailable" with a link to catalog search, and the rest of the site is unaffected (FR-015, FR-023).

## Clarifications *(mandatory once clarified)*

### Session 2026-11-30

Five ambiguities were resolved; each was a contradiction between `spec.md`, `research.md` and `data-model.md` rather than a missing preference.

- **Q: How deep is the topic hierarchy?** → **A: Exactly three tiers — Domain → Topic → Subtopic.** "Weakness" is a synonym for subtopic, not a fourth tier. Domains are flat and never nest inside other domains (the self-referential `parent_id` in the data model is dropped).
- **Q: Where do contribution opportunities live?** → **A: In their own curated catalog record type (Contribution Project)**, hand-seeded and maintainer-verified, not derived live from an external code-hosting API.
- **Q: Can one resource belong to several topics?** → **A: Yes — the resource-to-topic relationship is many-to-many.** A resource is stored once and appears under every topic it is associated with; the single-topic foreign key in the data model is replaced by a join.
- **Q: How is publication state tracked?** → **A: Every resource carries a publication state: draft, published, flagged, or archived.** Only `published` resources are publicly visible; approval publishes, verification failure flags, and removal archives rather than deletes.
- **Q: How is a broken or newly-paywalled link detected?** → **A: By an automated availability check that runs on a recurring schedule**, writes its result to the resource's verification history, and flags failures. The warning a learner sees is read from that stored state, never from a check performed while they wait.

### Session 2026-12-09

- Q: Must a community member sign in to submit a resource or report a broken one? → A: Submitting requires sign-in; reporting is anonymous but rate-limited.
- Q: What do learners see for a topic with no published resources, or an empty AI query? → A: Empty topic shows a "no verified resources yet" message with a link to submit one; an empty AI query is blocked client-side with an inline prompt and never sent to the model.
- Q: Should AI assistant queries be stored, and for how long? → A: Stored anonymously (query text and response, no user identifier) and deleted after 90 days.
- Q: What does the learner see when the AI assistant is down or too slow? → A: After a 10-second timeout or an error, the panel shows "Assistant unavailable" with a link to catalog search; the rest of the site is unaffected.
- Q: What happens to a submission a maintainer rejects? → A: It is marked "rejected" with mandatory review notes visible to the submitter, and the record is kept, not deleted.
- Q: When an automated link check fails, does the resource stay visible? → A: Yes, with a warning, until 3 consecutive checks fail; then it is flagged and hidden for maintainer review. A passing check resets the count.
- Q: Which roles may approve submissions? → A: Reviewer, maintainer, or administrator (decided 2026-12-13 during analysis remediation).
- Q: How fresh must a resource's verification be? → A: Within the past 92 days, on a rolling basis rather than per calendar quarter; overdue items stay public and show as due on the dashboard (decided 2026-12-13).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST display an interactive hierarchical topic map of exactly three tiers — domains, then topics, then subtopics (equivalently, weaknesses). Domains MUST NOT nest within other domains.
- **FR-002**: System MUST list free, publicly accessible resource links for each topic, each with verification status and last verified date. A single resource MAY be associated with more than one topic, and MUST appear under every topic it is associated with without being duplicated in the catalog.
- **FR-003**: System MUST provide a curated list of open-source cybersecurity projects that accept beginner contributions, each with name, short description, and contribution difficulty label. Contribution projects MUST be maintained as their own catalog record type and MUST pass the same maintainer verification gate as resources; they MUST NOT be fetched live from an external code-hosting service at request time.
- **FR-004**: System MUST include an AI assistant that accepts plain-language questions, retrieves verified resources from the catalog, and returns explanations with direct resource links.
- **FR-005**: System MUST allow users to filter resources by topic, skill level, resource type, access requirement, and free-access status.
- **FR-006**: System MUST display a warning on any published resource whose most recent automated availability check failed. The warning MUST be rendered from the stored check result, not from a check performed while the learner waits.
- **FR-007**: System MUST allow signed-in community members to submit resources for review; anonymous visitors MUST NOT be able to submit.
- **FR-008**: System MUST require approval by a reviewer, maintainer, or administrator before any submitted resource becomes publicly visible; approval is the action that moves a resource into the published state and counts as its first verification (FR-009). A resource whose free-access status is paid or unknown MUST NOT be approved or published.
- **FR-009**: System MUST record verification metadata for each published resource, including last verified date and verifier.
- **FR-010**: System MUST have a maintainer reverify every published resource and contribution project at least every 92 days. Overdue items stay public and appear on the maintainer dashboard as due; an item that fails reverification is flagged.
- **FR-011**: System MUST allow any visitor, signed in or not, to report broken, unsafe, or misleading resources, and MUST rate-limit anonymous reports to prevent abuse.
- **FR-012**: System MUST restrict maintainer dashboard access to users with assigned roles via server-side authorization.
- **FR-013**: System MUST provide global type-ahead search across topics, resources, weaknesses, and tools.
- **FR-014**: System MUST support deep linking to individual topics and resources.
- **FR-015**: System MUST remain fully functional (map, search, resources, submissions) even when the AI assistant service is unavailable.
- **FR-016**: System MUST record a publication state for every resource — draft, published, flagged, or archived — and MUST exclude every resource that is not published from public browsing, search results, and AI assistant answers.
- **FR-017**: System MUST check every published resource link automatically on a recurring schedule between manual reverifications, record each result in that resource's verification history, and move the resource to the flagged state after 3 consecutive failed checks. A passing check resets the failure count.
- **FR-018**: System MUST move a resource to the flagged state, and out of public view, when it is found to require payment for its advertised learning content.
- **FR-019**: System MUST preserve a resource's verification history when it is removed from publication; removal archives the record rather than deleting it.
- **FR-020**: System MUST keep topics with zero published resources visible on the map and, when one is opened, MUST show a "no verified resources yet" message with a link to submit a resource (sign-in required per FR-007).
- **FR-021**: System MUST block empty or whitespace-only AI assistant queries in the client with an inline prompt, and MUST NOT send them to the assistant.
- **FR-022**: System MUST store each AI assistant query and response without any user identifier, and MUST delete them 90 days after creation.
- **FR-023**: System MUST, when the AI assistant returns an error or does not respond within 10 seconds, show an "Assistant unavailable" message with a link to catalog search in the assistant panel.
- **FR-024**: System MUST, when a maintainer rejects a submission, mark it "rejected", require review notes, show those notes to the submitter, and retain the record rather than delete it.

### Key Entities *(include if feature involves data)*

- **Domain**: A top-level cybersecurity category (e.g., Web Security, Network Security); key attributes: name, description, topic count. Domains are flat — a domain never contains another domain.
- **Topic**: A subcategory within a domain (e.g., Cross-site Scripting); key attributes: name, parent domain, subtopic count, resource count, prerequisites.
- **Subtopic/Weakness**: A specific concept within a topic (e.g., Reflected XSS); key attributes: name, parent topic, related weaknesses. "Weakness" is a synonym for subtopic and is the third and deepest tier of the map.
- **Resource**: A free learning link; key attributes: title, URL, description, learning outcome, resource type, skill level, access requirements, free-access status, publication state, last verified date, verifier, attribution. A resource is associated with one or more topics (many-to-many), not a single topic.
- **Contribution Project**: An open-source cybersecurity project that accepts beginner contributions; key attributes: name, short description, repository URL, contribution difficulty label, publication state, last verified date, verifier. Curated in-platform and verified like a resource.
- **Submission**: A community-submitted resource awaiting review; key attributes: submitter, submitted date, review status (pending, approved, or rejected), review notes (required on rejection, visible to the submitter), attribution text.
- **AI Query**: A user question submitted to the assistant; key attributes: query text, assistant response, linked resources. Stored without any user identifier and deleted after 90 days.
- **Verification Record**: A history entry for a manual or automated verification of a resource or contribution project; key attributes: resource or project ID, source (manual or automated), verifier, verification date, result.
- **Resource Report**: A visitor's report that a resource is broken, unsafe, misleading, or paywalled; key attributes: resource, reason, optional details, reporter (absent when anonymous), status.
- **User and Role**: A signed-in person and their role — community member, reviewer, maintainer, or administrator (anonymous visitors have no account).
- **Audit Log Entry**: An append-only record of a maintainer action or scheduled-job run; key attributes: actor, action, target, before and after values, time.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Learners can navigate from any top-level domain to a topic and verify at least one resource within 30 seconds.
- **SC-002**: At least 95% of published resources passed their most recent scheduled availability check; any remainder display the FR-006 warning, and none has failed 3 consecutive checks while still public.
- **SC-003**: At least 5 open-source cybersecurity contribution projects are listed at launch.
- **SC-004**: The AI assistant provides a relevant verified resource link for at least 80% of recognized queries. A recognized query is a question about a topic that has at least one published resource, measured against a fixed evaluation set of at least 50 such questions.
- **SC-005**: Every published resource has a last verified date within the past 92 days.
- **SC-006**: Zero published resources are paywalled or require payment for advertised learning content.

## Assumptions

- Learners have stable internet connectivity to access external resource links.
- Resource data is verified manually before publication; automated ingestion enriches but does not bypass verification.
- Automated availability checking supplements manual verification (at least every 92 days); a passing automated check never substitutes for a maintainer's verification, and failing checks only warn (first failure) or flag (3 consecutive failures) a resource for maintainer review; they never archive it.
- Contribution projects are seeded and maintained by hand in the catalog; no live integration with a code-hosting API is required for Phase 1.
- The AI assistant reaches its model through an OpenAI-compatible API. The model is reached through the OpenRouter API in development, testing and production, because the hosting (Vercel + Supabase) cannot run a model itself. The assistant is optional and independent of the core platform.
- Mobile support is out of scope for Phase 1; desktop browsers are the primary target.
- "Maintainer roles" means reviewer, maintainer, and administrator. Reviewers approve or reject submissions and resolve reports; maintainers can also verify, flag, and archive resources and contribution projects; administrators can also change user roles.
- Every submission carries attribution text, which becomes the published resource's attribution.
- In Phase 1, maintainers change existing resources or contribution projects (editing fields, linking a resource to more topics) through reviewed seed migrations; an in-app editor is deferred to Phase 2.
- Public browsing and reporting a resource require no account; submitting a resource and maintainer functions require authentication.
- All resources must be freely accessible without paywalls; free-with-registration and free-with-limitations are acceptable with disclosure.
- The platform is hosted on Vercel (app, API routes, daily scheduled job) and Supabase (database, auth) for the MVP, with no other servers; migration to self-hosted infrastructure is considered in a later phase.
- Content is link-only: CyberMap does not host third-party content, exploit files, or malware samples.
- Exploit proof-of-concepts are conditionally permitted only after manual safety review.
- Ratings, comments, voting, and community discussions are deferred to Phase 2.
