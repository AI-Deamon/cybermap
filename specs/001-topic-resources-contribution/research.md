# Research: Topic Resources Contribution Map

## Technical Context Summary

### Stack Decisions (Q13)
- **Frontend/Backend**: Next.js + TypeScript + App Router
- **Database**: Supabase PostgreSQL
- **Authentication**: Supabase Auth + GitHub OAuth
- **Map Visualization**: D3.js (React state + D3 rendering)
- **Search**: PostgreSQL Full-Text Search (Postgres FTS)
- **Hosting**: Vercel
- **AI**: OpenAI-compatible chat API, grounded in catalog retrieval. via the OpenRouter API in all environments (revised 2026-12-09, was local Ollama)
- **Background Jobs**: Daily Vercel Cron calling `/api/cron/daily` (revised 2026-12-09, was a separate BullMQ worker)

### Database Tables (from Q13)
- users, roles, domains, topics, topic_prerequisites, subtopics, subtopic_relations, resources, resource_topics, contribution_projects, submissions, resource_reports, verification_history, audit_logs, ai_query_log
- Deferred to Phase 2: discovery_records. Dropped: reviews (the review lives on the submission row), resource_relations (replaced by topic_prerequisites and subtopic_relations)

The hierarchy is exactly three tiers — domains → topics → subtopics (a subtopic is what Q7/HexBrain call a "weakness"). Domains do not nest. `resource_topics` carries the many-to-many resource↔topic relationship, and `contribution_projects` holds the Q4 contribution opportunities as curated catalog records rather than live GitHub API results. See the 2026-11-30 clarification session in `spec.md`.

## Decisions Log

| Q | Decision | Key Rationale |
|---|----------|---------------|
| Q1 | Purpose | Free cyber learning resource discovery platform |
| Q2 | Org | Vulnerability classes primary, skill level secondary |
| Q3 | Verification | Manual maintainer review before publish |
| Q4 | Contributions | Open submissions, approval by a reviewer or higher role (clarified 2026-12-13) |
| Q5 | AI | Explain + recommend verified only |
| Q6 | Metadata | 11 common mandatory + resource-type-specific fields |
| Q7 | Viz | Hierarchical concentric-ring SVG, D3.js, zoom/pan |
| Q8 | Taxonomy | 15 curated domains |
| Q9 | AI model | Originally local Ollama + RAG; revised 2026-12-09 to the OpenRouter API with full-text retrieval |
| Q10 | Reverification | Manual at least every 92 days (rolling, revised 2026-12-13 from quarterly), plus a daily automated availability check: warn on first failure, flag after 3 consecutive failures |
| Q11 | Discovery | Hybrid community + automated, maintainer review |
| Q12 | Dashboard | Lifecycle states, audit trail, RBAC |
| Q13 | Tech | Vercel + Supabase managed MVP, portable design |
| Q14 | Auth | Supabase Auth + GitHub OAuth + RBAC (4 roles; anonymous visitors use Supabase's `anon` role — revised 2026-12-13) |
| Q15 | AI UI | Floating context-aware panel, independent service |
| Q16 | Content | Link-only, educational-first, conditional exploit PoC |
| Q17 | Community | Read-only MVP, submissions + reports allowed. Clarified 2026-12-09: submissions need sign-in; reports are anonymous and rate-limited |

## Reference Implementations

- HexBrain AI (hexbrainai.com): Next.js 15 + Turbopack, D3 concentric ring, 18 classes, 215 weaknesses, 15,244 reports, ~$4.9M bounties, 428 programs. AI assistant with Google OAuth, read-only.

## Risks & Open Questions

- **Decided 2026-12-09:** hosting is Vercel + Supabase only, so the model runs at OpenRouter in all environments. Remaining choice: which model, and the spend limit (before milestone M6).
- Supabase free tier capacity (monitor).
- Rate limits on GitHub API for automated discovery: Phase 2 only. The contribution list is served from `contribution_projects`, so a rate limit cannot break that page.
- Resolved 2026-12-09: worker hosting (none needed; Vercel Cron) and the 15 domains (proposed list below).

## Decisions from the 2026-12-09 clarification session

| Topic | Decision | Rationale | Alternatives considered |
|---|---|---|---|
| Anonymous report rate limiting (FR-011) | A Postgres counter over `resource_reports`, keyed by a salted hash of the client IP: 5 per hour anonymous, 20 per hour signed in. Enforced in the API route. | No new infrastructure; the table already exists and reports are low volume. Raw IPs are never stored. | Upstash/Redis limiter (extra service, YAGNI for MVP); CAPTCHA (friction, deferred unless abuse appears) |
| AI query retention (FR-022) | Anonymous rows; a scheduled job in the existing worker deletes rows older than 90 days. | Keeps gap analysis for SC-004 without holding personal data. | No logging (loses SC-004 signal); per-account indefinite retention (privacy cost) |
| AI timeout (FR-023) | 10-second server timeout, 503 on expiry or error; client mirrors it. | Bounded wait; the <3s target stays a performance goal, not a failure threshold. | Hide panel on health-check failure (flapping UI) |
| Reject flow (FR-024) | Separate `PUT /api/submissions/{id}/review` with approve/reject; reject requires notes, retained. | Audit principle; avoids re-reviewing the same URL. | Delete on reject |
| Empty states (FR-020/021) | Empty topic: 200 with empty list, UI empty state. Empty AI query: client block plus server 422. | Not an error condition; server check is defence in depth. | Hide empty topics |

The rate-limit numbers are plan-level defaults, not spec commitments, and can be changed without a spec update.

## Decisions from the 2026-12-09 gap review

| Topic | Decision | Rationale | Alternatives considered |
|---|---|---|---|
| Failed link checks (FR-006, FR-017) | First failure: visible with a warning. 3 consecutive failures: flagged and hidden. A pass resets the counter. | Tolerates short outages of external sites without hiding good resources; makes the FR-006 warning reachable. | Hide on first failure (warning unreachable); never hide (weakens SC-002) |
| Code layout | Single Next.js app; jobs as functions in `lib/jobs/` | App Router keeps API routes in the app; a backend/frontend split fights the framework. | `backend/` + `frontend/` folders |
| Scheduled jobs | One daily Vercel Cron call to `/api/cron/daily`, protected by `CRON_SECRET`, running link checks, the reverification-due list and the AI log purge in sequence | Removes BullMQ, Redis and a worker host; Hobby allows daily cron; ~200 links fit in one run. | BullMQ worker (needs Redis and a host); Supabase pg_cron + Edge Functions (splits job code across two runtimes) |
| AI provider | OpenAI-compatible client configured by `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, pointed at OpenRouter in all environments. | Hosting is Vercel + Supabase only, and neither runs a model. The same client works with Ollama or another host later by changing config. | Self-hosted Ollama (needs a server outside Vercel/Supabase) |
| AI model | Default `meta/muse-ember-1.1:free`, fallback `google/gemma-4-31b-it:free`, sent as OpenRouter's `models` fallback list. Use `response_format` JSON schema `{ answer, resource_ids[] }` and low reasoning effort. | Free; supports structured outputs, which the grounding rule relies on; low reasoning effort keeps it under the 10s timeout. Free variant is unmoderated, so it won't refuse legitimate security questions like how XSS works. | Gemma 4 31B as default (kept as fallback); Nemotron 3 Ultra (likely too slow for 10s); `openrouter/free` router (random model each call) |
| AI retrieval (FR-004, FR-016) | Postgres full-text search over published resources (title, description, learning outcome, topic names); top 8 passed to the model | Search index already exists for FR-013; no embeddings API or vector store; unpublishing a resource removes it from retrieval immediately because the query filters `status = 'published'`. | pgvector embeddings (extra API, re-embedding on edit, YAGNI for ~200 resources) |
| Grounding and prompt injection | Resource text sent as quoted data; the model returns resource IDs; the server renders links only for retrieved IDs and strips other URLs | Prevents invented links and injected instructions from submitted descriptions. | Trust model output as-is |
| Search (FR-013) | `GET /api/search` with Postgres `tsvector` plus prefix matching across domains, topics, subtopics and published resources. "Tools" are resources with `resource_type = 'tool'`. | Meets <500ms at MVP scale with no extra service. | Hosted search (Algolia, Meilisearch): another service |
| Paywall detection (FR-018) | Reports with reason `paywalled`, plus manual reverification at least every 92 days. A maintainer confirms and flags. | Automated paywall detection is unreliable; reports and humans are dependable. | Automated page scraping |
| Contribution projects verification (FR-003) | Same daily link check and 92-day reverification as resources; `verification_history` references either a resource or a project | Spec requires the same gate. | Separate history table |
| Testing | Vitest for unit and route-handler integration tests, Playwright for E2E with axe | One unit runner (YAGNI); Supertest is a poor fit for App Router route handlers. | Jest + Vitest + Supertest |
| SSRF | Safe fetcher: http(s) only; resolve DNS and reject private, loopback, link-local, CGNAT and metadata ranges (IPv4 and IPv6); re-check on each redirect, max 3; 10s timeout; 1 MB body cap; HEAD then GET fallback | Link checker fetches attacker-controllable URLs. | Plain fetch |
| Observability | Structured JSON logs; free-tier error tracker; per-run job summary in the dashboard | Enough to see failures without running infrastructure. | Full metrics stack |
| Accessibility | WCAG 2.1 AA target; keyboard-operable map plus list-view equivalent; axe checks in Playwright | D3 SVG maps are otherwise unusable with screen readers. | None |
| License compliance | MIT LICENSE; CI fails on dependencies outside an MIT-compatible allowlist (MIT, BSD, Apache-2.0, ISC) | Constitution: Open Source Compliance. | Manual review |

## Proposed 15 Domains (Q8)

Proposed 2026-12-09 for seeding. Maintainers may rename them before launch; the count stays 15.

1. Web Application Security
2. Network Security
3. Cryptography
4. Identity & Access Management
5. Cloud Security
6. Secure Software Development
7. Mobile Security
8. Malware Analysis & Reverse Engineering
9. Binary Exploitation
10. Digital Forensics & Incident Response
11. Security Operations & Detection Engineering
12. Threat Intelligence
13. Penetration Testing & Red Teaming
14. IoT, Embedded & Hardware Security
15. Governance, Risk & Compliance

## Decisions from the 2026-12-13 analysis remediation

| Topic | Decision | Rationale | Alternatives considered |
|---|---|---|---|
| Who approves submissions (FR-008) | Reviewer, maintainer or administrator | Matches the contract; keeps the review queue moving with a small team | Maintainers only |
| Verification freshness (FR-010, SC-005) | Rolling 92 days; overdue items stay public and show as due | Calendar quarters made every resource non-compliant on the first day of each quarter | Calendar quarter with grace period |
| Approval counts as verification (FR-009) | Approval writes a manual verification record and sets `last_verified`/`verifier` | Otherwise every newly approved resource would break SC-005 | Separate verify step after approval |
| Paid resources (SC-006) | Database CHECK: only free, free-with-registration or free-with-limitations can be published | Enforced in one place, whatever code path publishes | Application-level check only |
| Cron method | `GET /api/cron/daily` | Vercel Cron only sends GET | POST (would return 405) |
| Link-check run time | 10 concurrent checks, 50s default budget, oldest first | Fits Vercel function limits; unfinished items roll to the next day | Sequential checks |

