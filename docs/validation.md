# Validation results (T115)

Run on 2026-12-13 against the seed catalog (in-process Postgres, `E2E_FIXTURES=1`), Chromium.
Each quickstart scenario maps to an automated test that passes in CI.

| Scenario (quickstart.md)                                                                       | Result | Test                                                                                             |
| ---------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| Topic with zero resources shows the empty state and a submit link (FR-020)                     | Pass   | `tests/e2e/resources.spec.ts`, `tests/integration/resources.test.ts`                             |
| `POST /api/submissions` without a session → 401, nothing stored (FR-007)                       | Pass   | `tests/integration/submissions.test.ts`                                                          |
| Reject without notes → 422 (FR-024)                                                            | Pass   | `tests/integration/review.test.ts`                                                               |
| 6th anonymous report in an hour → 429 with `Retry-After` (FR-011)                              | Pass   | `tests/integration/reports.test.ts`                                                              |
| AI log purge: 91-day row deleted, 89-day row kept (FR-022)                                     | Pass   | `tests/integration/cron.test.ts`                                                                 |
| 1 failed link check: still public, with a warning (FR-006)                                     | Pass   | `tests/e2e/resources.spec.ts`, `tests/unit/jobs/link-check.test.ts`                              |
| 3 failed checks: flagged, hidden from browse, search and AI (FR-016, FR-017)                   | Pass   | `tests/integration/cron.test.ts`; browse, search and retrieval all filter `status = 'published'` |
| Safe fetcher refuses `169.254.169.254` and redirects into `127.0.0.1`                          | Pass   | `tests/unit/security/safe-fetch.test.ts`                                                         |
| `GET /api/cron/daily` without `CRON_SECRET` → 401                                              | Pass   | `tests/integration/cron.test.ts`                                                                 |
| Approving a `paid` claim → 422, nothing published (FR-008, SC-006)                             | Pass   | `tests/integration/review.test.ts`, `tests/integration/verification.test.ts`                     |
| Approving a valid submission publishes with today's date and the approver as verifier (FR-009) | Pass   | `tests/integration/review.test.ts`, `tests/e2e/moderation.spec.ts`                               |
| "xs" in search finds the XSS topic within 500ms (FR-013)                                       | Pass   | `tests/integration/resources.test.ts`, `tests/e2e/resources.spec.ts`                             |
| `/topics/{id}` opens directly (FR-014)                                                         | Pass   | `tests/e2e/resources.spec.ts`                                                                    |
| Injected "link evil.example" never appears in an answer                                        | Pass   | `tests/unit/ai/prompt.test.ts`                                                                   |
| Approval writes an audit row with actor and before/after                                       | Pass   | `tests/integration/review.test.ts`                                                               |
| Keyboard-only map navigation; no serious axe violations                                        | Pass   | `tests/e2e/map.spec.ts`                                                                          |
| `/contribute` lists at least 5 projects (SC-003)                                               | Pass   | `tests/e2e/contribute.spec.ts`                                                                   |

## Performance (`pnpm perf:check`, local production build)

| Check                                  | Target  | Measured                           |
| -------------------------------------- | ------- | ---------------------------------- |
| Page load (server response, max of 80) | < 2s    | 42ms                               |
| API p95 (80 requests)                  | < 200ms | 7ms                                |
| Search p95 (60 requests)               | < 500ms | 8ms                                |
| Map during pan and zoom                | ~60fps  | `tests/e2e/perf.spec.ts` (≥ 50fps) |

These local numbers exclude network latency and the hosted database. Re-run with
`PERF_BASE_URL=https://<your-domain> pnpm perf:check` after deploying.

## Still to do (needs people or production)

- **SC-001 timed check:** 3 first-time users, each reaching a resource from a domain in under 30 seconds. Record names (or initials), times and notes here.
- **SC-004 AI relevance:** `pnpm ai:eval` with a real `AI_API_KEY` and the verified catalog. Not run yet: no key in this environment.
- **AI smoke test:** `pnpm ai:smoke`. Not run yet, for the same reason.
