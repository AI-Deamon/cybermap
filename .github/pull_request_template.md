## What and why

<!-- What does this change, and which requirement or task does it implement (FR-0xx / T0xx)? -->

## Security review (required on every PR)

- [ ] No user-submitted text is rendered as raw HTML; links go through `SafeLink`
- [ ] Any fetch of a submitted URL goes through `src/lib/security/safe-fetch.ts`
- [ ] New or changed routes check the caller's role on the server
- [ ] New tables have RLS policies; public reads are limited to published rows
- [ ] Every maintainer state change writes an audit log row
- [ ] No secrets in code, logs or client bundles
- [ ] New dependencies pass `pnpm license:check`

## Tests

- [ ] Unit/integration tests added or updated; coverage stays above 85%
- [ ] E2E updated if a user-facing flow changed
