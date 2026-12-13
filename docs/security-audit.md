# Pre-launch security review (T111)

**Status:** first pass, written during implementation on 2026-12-13 by the AI coding assistant. The
constitution requires a human security review before launch. A maintainer must go through this
document, re-check each item, and sign off below.

**Scope:** RLS policies, authentication and role checks, the SSRF-safe fetcher, prompt injection and
grounding, rate limits, secret handling, HTTP security headers, dependency vulnerabilities.

## Summary

| #   | Area           | Finding                                                                                        | Severity                | Status                                                                                                                             |
| --- | -------------- | ---------------------------------------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Dependencies   | `next` pinned `postcss` with 2 high and 2 moderate advisories (GHSA-fxqj-rqcc-2cmp and others) | High (build-time only)  | **Fixed**: pnpm override `next>postcss ^8.5.23`; `pnpm audit` reports none                                                         |
| 2   | AI assistant   | No limit on `POST /api/ai-query`; one client could drain the shared OpenRouter daily quota     | Medium                  | **Fixed**: 10 requests/minute per hashed client key, kept in memory so nothing is written to `ai_query_log`                        |
| 3   | Submissions    | A signed-in user could flood the review queue                                                  | Low                     | **Fixed**: at most 10 pending submissions per user (429)                                                                           |
| 4   | Test sign-in   | `E2E_FIXTURES=1` enables cookie sign-in as any fixture user                                    | Medium if misconfigured | **Fixed**: refused when `DATABASE_URL` is set or `VERCEL_ENV=production`; the fixture database is in-memory and holds no real data |
| 5   | AI limiter     | The AI limit is per server instance; many instances multiply it                                | Low                     | **Open**: accepted for launch. Add a Vercel Firewall rate-limit rule on `/api/ai-query` if abuse appears                           |
| 6   | Error tracking | No error tracker wired (task T024)                                                             | Low                     | **Open**: structured JSON logs only                                                                                                |

No high-severity findings remain open.

## Checks performed

### Row Level Security

- RLS is enabled on every table (`0006_rls.sql`). The anon and authenticated roles can read only
  published taxonomy, resources and projects, their own submissions, and nothing in `audit_logs`,
  `ai_query_log` or `resource_reports` (reviewers excepted). There are no write policies: every write
  goes through the server.
- The server connects as the table owner and enforces roles in code, so RLS is a second layer for
  anyone using the public anon key against the Supabase Data API. Covered by `tests/integration/rls.test.ts`.

### Authentication and roles

- Every write route calls `requireUser()` or `requireRole()`. Role checks use rank, so higher roles
  include lower ones. Covered per route in the integration tests (401/403 cases).
- The server validates the session with `supabase.auth.getUser()`, never the unverified cookie session.
- The sign-in `next` parameter goes through `safeNextPath`, which allows only same-site relative paths.
- Admin pages call `requirePageRole`: anonymous visitors are redirected, low roles get 404.
- The last administrator can't be demoted. The check locks the admin rows in the same transaction.

### SSRF-safe fetcher (`src/lib/security/safe-fetch.ts`)

- http(s) only, no credentials in URLs.
- Every resolved address is checked at connect time through the socket `lookup` hook, which also
  stops DNS rebinding. IP-literal hosts are checked before connecting.
- Blocks private, loopback, link-local, CGNAT, metadata, documentation, multicast and reserved
  ranges, for IPv4 and IPv6, including IPv4-mapped IPv6.
- Each redirect hop is re-checked, with at most 3 redirects, a 10s overall timeout and a 1 MB body cap.
- Covered by `tests/unit/security/safe-fetch.test.ts` (30 cases).

### Prompt injection and grounding

- Catalog text goes to the model only as a JSON data block in the user message. The system prompt
  says it is untrusted, and URLs are never sent.
- The answer is parsed as JSON. Only resource ids that were actually retrieved are kept, and all URLs
  and markdown links are stripped from the text. Links shown to users come from the database, never
  from the model.
- Covered by `tests/unit/ai/*.test.ts`, including an injected "link evil.example" instruction.

### Rate limits and abuse

- Reports: 5 per hour per salted IP hash when anonymous, 20 per user when signed in, counted in
  Postgres (`resource_reports`). Raw IPs are never stored. On Vercel, `x-forwarded-for` is set by
  the platform, not the client.
- AI: see findings 2 and 5. Submissions: see finding 3.

### Secrets

- `.env*` is git-ignored except `.env.example`, which holds placeholders only.
- The service-role key, `DATABASE_URL`, `AI_API_KEY`, `CRON_SECRET` and `IP_HASH_SALT` are read
  only in server code. `server-only` guards the Postgres and admin clients.
- The cron route compares the bearer token in constant time and returns 401 when `CRON_SECRET` is unset.

### Output and headers

- User-supplied text is rendered through React (escaped). Links render through `SafeLink`, which
  allows only http(s) and adds `rel="noopener noreferrer nofollow"`. The database also requires
  `^https?://` on every stored URL.
- CSP with a per-request nonce and `strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'`;
  plus `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy, HSTS and a restrictive
  `Permissions-Policy`. An E2E test checks for CSP violations.

### Audit trail

- Every moderation write (review, verify, report resolution, flag, archive, role change, daily job)
  writes an `audit_logs` row in the same transaction. `audit_logs` and `verification_history` are
  append-only, enforced by a trigger.

## Sign-off

| Reviewer  | Date | Result |
| --------- | ---- | ------ |
| _pending_ |      |        |
