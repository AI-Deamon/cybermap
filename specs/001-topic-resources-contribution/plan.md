# Implementation Plan: Topic Resources Contribution Map

**Branch**: `001-topic-resources-contribution` | **Date**: 2026-12-09 (revised after the 2026-12-09 clarification session and gap review; first drafted 2026-11-30) | **Spec**: [link](spec.md)

**Input**: Feature specification from `/specs/001-topic-resources-contribution/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Build CyberMap — an open-source, community-maintained, verified cybersecurity learning resource discovery platform. The MVP delivers an interactive three-tier topic map (15 cybersecurity domains → topics → subtopics, with resources attached to topics rather than forming a tier of their own) with free resource links, a curated contribution-opportunities catalog, and a context-aware AI assistant grounded in the verified catalog.

Primary requirement: **Learners can browse the topic map, discover free verified resources, and receive grounded AI guidance without encountering paywalled or unverified content.**

## Technical Context

```
Language/Version: TypeScript 5.x (strict mode)
Primary Dependencies: Next.js 15 (App Router), React 19, Zod (validation), Tailwind CSS (styling), D3.js (SVG map), Supabase JS (Postgres + Auth), Postgres Full-Text Search, OpenAI-compatible chat client (OpenRouter API), Vercel Cron (scheduled jobs)
Storage: PostgreSQL (Supabase) — users, roles, domains, topics, topic_prerequisites, subtopics, subtopic_relations, resources, resource_topics, contribution_projects, submissions, resource_reports, verification_history, audit_logs, ai_query_log
Testing: Vitest (unit + route-handler integration) + Playwright (E2E, incl. axe accessibility checks); coverage gate 85% in CI
Target Platform: Web (desktop-first for MVP; mobile out of scope Phase 1)
Project Type: Web application (single Next.js app)
Performance Goals: Map interactions 60fps; Search <500ms; AI query <3s typical, 10s hard timeout; Page load <2s
Constraints: <200ms p95 API latency; Supabase free tier capacity; Vercel Hobby cron runs at most once per day; RLS on all privileged access; audit logging mandatory; vendor-neutral Postgres design for future Oracle Cloud migration
Scale/Scope: MVP: 15 domains, initial catalog ~200 resources, 5+ contribution projects; Phase 2 later: 10k+ users, discussions, voting
Hosting: Vercel (app, API routes, daily cron) + Supabase (Postgres, Auth). No other servers. AI model via the OpenRouter API in all environments: default `meta/muse-ember-1.1:free`, fallback `google/gemma-4-31b-it:free`.
```

Removed from the 2026-11-30 draft: BullMQ and Redis (scheduled work runs as Vercel Cron route handlers, so no worker host is needed), the Ollama-specific client (replaced by an OpenAI-compatible client that works with OpenRouter, Ollama or any other compatible host), Jest and Supertest (Vitest covers both), and `discovery_records` (the discovery pipeline is Phase 2).

## Constitution Check

```
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Result: PASS (re-checked 2026-12-09 after design changes)

Checks against CyberMap constitution (v2.0.0):

1. Open Contribution — PASS
   Community submissions + open-source contribution opportunities. Each module
   (map, catalog, submissions, reports, assistant, jobs) is self-contained and
   tested independently.

2. Learning-Centric Mapping — PASS
   Core deliverable is the three-tier map; topic prerequisites and related
   subtopics are modeled so the map shows connections, not just a tree.

3. Resource Curation — PASS
   Manual verification before publication; reverification at least every 92 days; daily
   automated link checks; free-only policy; same gate for contribution projects.

4. Transparency & Auditability — PASS
   Every maintainer action (approve, reject, verify, flag, archive, role change,
   report resolution) writes to audit_logs. Verification history is append-only.
   AI query logs are anonymous with 90-day retention (FR-022).

5. Simplicity & YAGNI — PASS
   No queue or worker service, no vector store, one test runner, one app.
   Discovery pipeline and exploit-PoC review deferred to Phase 2.

Open Source Compliance — PASS (planned)
   MIT LICENSE file at repo root; CI license check on dependencies
   (MIT-compatible allowlist); security review required on every PR.

Development Workflow — PASS (planned)
   Branch protection on main: CI green, 2 approvals, coverage >= 85%.

Compliance Status: PASS — no constitution violations identified.
```

## Project Structure

### Documentation (this feature)

```text
specs/001-topic-resources-contribution/
├── spec.md              # Feature spec, incl. the Clarifications log
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── api.md           # Phase 1 output
└── tasks.md             # /speckit-tasks output
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── map/                 # Interactive map page
│   ├── topics/[id]/         # Topic deep link (FR-014)
│   ├── resources/[id]/      # Resource deep link (FR-014)
│   ├── contribute/          # Contribution projects list
│   ├── submit/              # Submission form (sign-in required)
│   ├── me/submissions/      # Submitter's own submissions + review notes
│   ├── admin/               # Maintainer dashboard: queue, reports, verification, audit log
│   └── api/
│       └── cron/daily/      # Scheduled jobs entry point (Vercel Cron)
├── components/              # map, resources, search, assistant
├── lib/
│   ├── db/                  # Queries; RLS-aware Supabase clients
│   ├── auth/                # Session + role checks (server-side)
│   ├── ai/                  # OpenAI-compatible client, retrieval, prompt building
│   ├── jobs/                # Link check, reverification due list, AI log purge
│   ├── security/            # Safe URL fetcher (SSRF guard), rate limiter, sanitizing
│   └── audit/               # Audit log writer
supabase/
├── migrations/
└── seed/                    # 15 domains, launch topics, ~200 resources, 5+ projects
tests/
├── unit/
├── integration/             # Route handlers against a local Supabase
└── e2e/                     # Playwright + axe
```

**Structure Decision**: One Next.js app. API routes live inside the app (App Router route handlers). Scheduled jobs are plain functions in `lib/jobs/`, triggered by one daily Vercel Cron call to `/api/cron/daily`. They can move to a separate worker later without being rewritten.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No constitution violations requiring justification.

## Implementation Phases

### Release 1: MVP (spec Phase 1; everything the spec requires)

Deliverable: A launchable CyberMap where learners browse the map, find free verified resources, search, and ask the AI assistant; contributors submit and report; maintainers review, verify and moderate.

**Objectives**:
1. Next.js + Supabase scaffold; MIT LICENSE; CI with tests, coverage gate, lint, dependency-license check, and branch protection
2. Database schema, migrations, RLS policies, audit log writer
3. Roles and server-side authorization (FR-012); GitHub sign-in
4. Three-tier topic map with D3, keyboard-navigable, with a list-view fallback for screen readers
5. Resource listing, filters (FR-005), publication-state gating (FR-016), empty states (FR-020)
6. Deep-link pages for topics and resources (FR-014)
7. Global type-ahead search over domains, topics, subtopics and resources, including tools (FR-013)
8. Contribution projects list (FR-003)
9. Sign-in-gated submissions with approve/reject review (FR-007, FR-008, FR-024)
10. Anonymous, rate-limited reports, and a maintainer reports queue (FR-011, FR-018)
11. Maintainer dashboard: review queue, reports, verification, flagged items, audit log
12. Daily scheduled jobs: link check for resources and contribution projects (FR-017), reverification-due list (FR-010), AI log purge (FR-022)
13. AI assistant: Postgres full-text retrieval over published resources, OpenAI-compatible model call, 10s timeout and fallback (FR-004, FR-015, FR-021, FR-023)
14. Seed content: 15 domains, launch topics, ~200 verified resources, 5+ contribution projects
15. Error tracking and structured logs
16. Deploy to Vercel

**Milestones**:
- M1: Scaffold, CI, LICENSE, schema, migrations, RLS and roles pass
- M2: Map page renders the 15 seeded domains, keyboard-navigable
- M3: Resources, filters, deep links and search working against seed data
- M4: Submit → review (approve/reject) → publish flow; reports and maintainer dashboard; every action audited
- M5: Daily jobs running: link check with 3-strike flagging, reverification list, purge
- M6: AI assistant grounded in published resources, with timeout fallback
- M7: Seed content verified within the past 92 days (SC-005); AI evaluation passes (SC-004); pre-launch security audit has no open high findings; production deployment

### Release 2: Growth & Automation

- Maintainer UI to create and edit resources and contribution projects and to link a resource to more topics (Release 1 uses reviewed seed migrations)

- Hybrid discovery pipeline (automated candidates + maintainer review), with `discovery_records`
- Content policy workflow for dual-use and exploit-PoC resources (no PoCs are published in Phase 1)
- Move scheduled jobs to a worker if the daily cron becomes too coarse or too slow

### Release 3: Expansion

- Additional domains
- Discussions, voting, ratings (Q17 Phase 2 deferral)
- Self-hosted Oracle Cloud deployment (Q13 future)

## Cross-Cutting Requirements

These apply to every task generated from this plan.

**Security** (see research.md for details)
- **SSRF**: The link checker fetches submitted URLs, so it MUST go through `lib/security` safe fetch. That means http(s) only, DNS resolved and checked against private, loopback, link-local and cloud-metadata ranges, re-checked on every redirect, a maximum of 3 redirects, a 10s timeout, and response body size capped.
- **Prompt injection**: Retrieved resource text is passed to the model as quoted data, never as instructions. The model may only link resources whose IDs were retrieved; the server drops any other URL in the answer.
- **Output escaping**: All user-submitted text is rendered as text, never as raw HTML. The only links rendered from submissions are `http(s)` URLs.
- **Secrets**: The service-role key, AI API key and cron secret are server-only. `/api/cron/daily` requires the `CRON_SECRET` bearer token.

**Accessibility**: WCAG 2.1 AA target. The map is reachable and operable by keyboard, and every map view has an equivalent list view. Playwright runs axe checks on the main pages.

**Observability**: Structured JSON logs from route handlers and jobs. An error tracker is on the free tier. Each daily job writes a summary (items checked, failed, flagged, purged) to the logs and to the admin dashboard.

**Audit**: Every maintainer or administrator state change writes one `audit_logs` row: actor, action, target, before, after, reason.

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Free-model daily cap: 50 requests/day, rising to 1,000/day after a one-time $10 credit purchase; 20/min | Buy the $10 credits before launch; a 429 falls through to the fallback model, then to "Assistant unavailable" (FR-023) |
| A free model is withdrawn (the free list shrank from 28+ to 13 between Sept and Nov 2026) | Model IDs are config; OpenRouter `models` fallback list; swap without a code change |
| OpenRouter outage or cost growth | Site works without AI (FR-015); per-request token cap; monthly spend limit on the OpenRouter key; client is OpenAI-compatible, so the host can change via config |
| OpenRouter sends learner queries to a third party | No user identifiers sent; choose a model/provider that does not train on prompts; state this on the assistant panel |
| Vercel Hobby cron is once per day and functions have time limits | Link checks run in batches ordered by `last_checked`; ~200 resources fit in one run; move to a worker in Phase 2 if needed |
| Supabase free tier capacity | Optimize queries, add pagination, monitor usage |
| Resource verification overhead | Daily automated checks + 3-strike flagging + 92-day manual reverification |
| Anonymous report abuse | Postgres-backed per-client-key rate limit (5/hour anonymous); add CAPTCHA only if abuse appears |
| SSRF via submitted URLs | Safe fetcher (see Cross-Cutting Requirements) |
| Seed content not ready | Seed curation is milestone M7 with its own tasks; launch blocked until SC-003 and SC-005 hold |
| Content policy compliance | Link-only; no exploit PoCs in Phase 1 |

## Next Steps

- Task breakdown via `/speckit-tasks`
- Before launch: buy $10 of OpenRouter credits once (raises the free-model cap from 50 to 1,000 requests/day) and set a spend limit on the key
- At M6: check Muse Ember answers 10 sample questions within the 10s timeout; swap to the fallback if not
