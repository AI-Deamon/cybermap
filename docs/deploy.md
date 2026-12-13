# Deploying CyberMap

Production runs on **Vercel** (the Next.js app and the daily cron) and **Supabase** (Postgres and GitHub sign-in).
The AI assistant calls **OpenRouter**. Every service has a free tier; the only spend is a one-time
$10 OpenRouter credit (see step 5).

## 1. Supabase project

1. Create a project at supabase.com. Pick a region close to your Vercel region.
2. **Authentication → Providers → GitHub**: enable it. Create a GitHub OAuth app
   (GitHub → Settings → Developer settings → OAuth Apps) with the callback URL Supabase shows
   (`https://<project>.supabase.co/auth/v1/callback`). Paste its client ID and secret into Supabase.
3. **Authentication → URL configuration**: set the Site URL to your production URL and add
   `https://<your-domain>/auth/callback` to the redirect allow list. Add `http://localhost:3000/auth/callback` for local development.
4. **Project settings → Database → Connection string**: copy
   - the **transaction pooler** URL (port 6543) → `DATABASE_URL`
   - the **session pooler** URL (port 5432) → `MIGRATION_DATABASE_URL`
5. **Project settings → API**: copy the project URL, the anon key and the service-role key.

## 2. Vercel project

1. Import the GitHub repository in Vercel. Framework preset: Next.js. Root: the repo root.
2. The `vercel-build` script runs `pnpm db:migrate && next build`, so pending migrations are applied on every deploy before the build.
3. Set the environment variables below for **Production** (and Preview, with a separate Supabase project if you can).

| Variable                        | Value                                               |
| ------------------------------- | --------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Supabase project URL                                |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key                                   |
| `SUPABASE_SERVICE_ROLE_KEY`     | Supabase service-role key (server only)             |
| `DATABASE_URL`                  | Transaction pooler URL, port 6543                   |
| `MIGRATION_DATABASE_URL`        | Session pooler URL, port 5432                       |
| `NEXT_PUBLIC_APP_URL`           | `https://<your-domain>`                             |
| `AI_BASE_URL`                   | `https://openrouter.ai/api/v1`                      |
| `AI_API_KEY`                    | OpenRouter key (step 5)                             |
| `AI_MODEL`                      | `meta/muse-ember-1.1:free`                          |
| `AI_FALLBACK_MODELS`            | `google/gemma-4-31b-it:free`                        |
| `CRON_SECRET`                   | 32+ random characters (`openssl rand -hex 32`)      |
| `IP_HASH_SALT`                  | 32+ random characters, different from `CRON_SECRET` |
| `LINK_CHECK_BUDGET_MS`          | `50000`                                             |

**Never set `E2E_FIXTURES` in Vercel.** It is for local tests only, and the app refuses it when
`DATABASE_URL` is set or `VERCEL_ENV=production`.

## 3. Daily cron

`vercel.json` registers `GET /api/cron/daily` at 04:00 UTC. Vercel adds
`Authorization: Bearer $CRON_SECRET` automatically. The Hobby plan allows one daily cron, which is all
CyberMap needs. The function's `maxDuration` is 60s, and the link check stops at
`LINK_CHECK_BUDGET_MS` and continues the next day.

To run it by hand: `curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/daily`,
or `pnpm jobs:daily` locally against `DATABASE_URL`.

## 4. Seed and first administrator

1. Run `pnpm db:seed` once (locally, with production `DATABASE_URL`/`MIGRATION_DATABASE_URL` in `.env.local`).
   This adds the 15 domains, topics, and **draft** candidate resources and projects. Drafts are not public.
2. Sign in on the site with GitHub once, so your user row exists.
3. Promote yourself in the Supabase SQL editor:
   ```sql
   update users set role_id = (select id from roles where name = 'administrator')
   where github_username = '<your-github-username>';
   ```
4. Further role changes go through **Dashboard → Users** and are audited.
5. Verify the launch catalog in **Dashboard → Verification → Drafts** (task T107). Each "Verified OK"
   publishes the item with today's date and you as verifier.

## 5. OpenRouter key and spend limit

1. Create an account at openrouter.ai and buy **$10 of credits once**. Free (`:free`) models stay free,
   but an account with at least $10 of credits gets a much higher daily request limit for them.
2. Create an API key and set its **credit limit** to a small number (for example $1). Free models
   don't use credits, so this only caps damage if a paid model is ever configured by mistake.
3. Run `pnpm ai:smoke`. If the default model fails, set `AI_MODEL` to the fallback and run it again.
4. Run `pnpm ai:eval` after the catalog is verified. It must report at least 80% (SC-004).

## 6. Before launch

- `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm test:e2e && pnpm license:check`
- `PERF_BASE_URL=https://<your-domain> pnpm perf:check`
- Review open items in `docs/security-audit.md`.
- Enable branch protection on `main` (see `CONTRIBUTING.md`).
