# CyberMap

An open-source map of free, verified cybersecurity learning resources. Learners browse
15 domains → topics → subtopics, find free resources for each topic, discover beginner-friendly
open-source projects, and can ask an AI assistant that only recommends verified resources.

- **Stack:** Next.js 15 (App Router), TypeScript, Tailwind, D3, Supabase (Postgres + GitHub sign-in), Vercel
- **AI:** OpenRouter (OpenAI-compatible API), grounded in the verified catalog
- **License:** MIT

## Quick start

```bash
corepack enable
pnpm install
cp .env.example .env.local     # fill in Supabase and OpenRouter values
pnpm db:migrate && pnpm db:seed
pnpm dev                       # http://localhost:3000
```

No Supabase yet? Preview with an in-memory database and test users:

```bash
pnpm build && E2E_FIXTURES=1 pnpm start
# sign in as a test user by setting the cookie e2e_user to one of the ids in supabase/fixtures/e2e.sql
```

## Architecture

```
Browser ── Next.js on Vercel ──┬── Postgres (Supabase, via postgres.js + transaction pooler)
  map (D3), search,            ├── Supabase Auth (GitHub OAuth)
  assistant panel              └── OpenRouter (AI answers, 10s timeout)
                    Vercel Cron ─► GET /api/cron/daily: link check → reverification list → AI log purge
```

| Path                   | What lives there                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `src/app/`             | Pages (`/map`, `/topics/[id]`, `/resources/[id]`, `/contribute`, `/submit`, `/admin/*`) and API routes (`src/app/api/`) |
| `src/components/`      | Map, resources, search, assistant, admin UI                                                                             |
| `src/lib/db/`          | Database access. `getDb()` returns Postgres in production, PGlite in tests                                              |
| `src/lib/auth/`        | Session lookup, role checks (`requireRole`), page guards                                                                |
| `src/lib/ai/`          | Retrieval, prompt, model client, grounding filter                                                                       |
| `src/lib/security/`    | SSRF-safe fetcher, rate limits, IP hashing, CSP                                                                         |
| `src/lib/jobs/`        | Daily link check, reverification list, AI log purge                                                                     |
| `supabase/migrations/` | Schema, constraints, RLS. `supabase/seed/` holds the taxonomy and draft candidates                                      |
| `tests/`               | `unit/`, `integration/` (real migrations on PGlite), `e2e/` (Playwright + axe), `eval/`                                 |
| `docs/`                | Deployment, security review, validation results                                                                         |

Key rules: only free resources can be published (enforced by a database constraint), the assistant
can only link resources it retrieved from the published catalog, and every moderation action writes
an append-only audit row.

## Commands

| Command                                             | Does                                              |
| --------------------------------------------------- | ------------------------------------------------- |
| `pnpm test` / `pnpm test:coverage`                  | Unit and integration tests (coverage gate: 85%)   |
| `pnpm test:e2e`                                     | Builds and runs the browser tests in fixture mode |
| `pnpm lint`, `pnpm typecheck`, `pnpm license:check` | CI checks                                         |
| `pnpm jobs:daily`, `pnpm purge:ai-queries`          | Run scheduled jobs by hand against `DATABASE_URL` |
| `pnpm ai:smoke`, `pnpm ai:eval`                     | Check the AI model (needs `AI_API_KEY`)           |
| `pnpm perf:check`                                   | Response-time check against a running server      |

Deploying: see [`docs/deploy.md`](docs/deploy.md). Contributing and moderating: see [`CONTRIBUTING.md`](CONTRIBUTING.md).
Design docs: `specs/001-topic-resources-contribution/`.
