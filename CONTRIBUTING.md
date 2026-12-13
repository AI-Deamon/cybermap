# Contributing to CyberMap

Thanks for helping learners find free, verified security resources.

## Ground rules

- CyberMap is MIT licensed. By contributing you agree your contribution is released under it.
- Content is link-only: we never host third-party material, exploit files or malware.
- Resources must be free to access (free, free with registration, or free with limitations).

## Workflow

1. Branch from `main` with a short prefix: `feat/…`, `fix/…`, `docs/…`.
2. Open a pull request against `main` and fill in the template, including the security review.
3. A PR merges only when **CI is green**, **coverage stays above 85%** and it has **two approvals**.
4. Trivial changes (typos, comments) may merge with one maintainer sign-off.

### Branch protection on `main`

Configure in GitHub → Settings → Branches → `main`:

- Require a pull request before merging, with **2 approving reviews**
- Require status checks to pass: `checks`, `e2e`
- Block force pushes and direct pushes

## Local setup

See `specs/001-topic-resources-contribution/quickstart.md`. In short:

```bash
corepack enable
pnpm install
cp .env.example .env.local   # fill in values
pnpm db:migrate && pnpm db:seed
pnpm dev
```

Tests: `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm test:coverage`.

## Suggesting a resource

Use **Submit a resource** on the site (sign in with GitHub). A reviewer checks every submission
before it is published. To report a broken, unsafe or paywalled link, use **Report** on the
resource card; no account needed.

## Moderation guide

Roles, from lowest to highest: **community member** (submit, report), **reviewer** (review
submissions and reports), **maintainer** (verify, archive, audit log), **administrator** (roles).
Each role can do everything the roles below it can. Everything you do in the dashboard is audited.

**Review queue** (`/admin/submissions`, reviewer+)

- Approve only resources that are free to access and match the topic. Check the link yourself.
  Approving publishes the resource straight away, with today's date and you as verifier.
- A submission marked _Paid_ or _Unknown_ can't be approved. Reject it, or ask the submitter.
- Rejecting needs notes. The submitter sees them on _My submissions_, so be clear and kind.

**Reports** (`/admin/reports`, reviewer+)

- _Confirm and hide resource_ flags the resource, which removes it from the map, search and the
  assistant. Use it for paywalls, unsafe content and dead links you've confirmed.
- _Reviewed, keep_ when the report was fixed or wrong. _Dismiss_ for spam.

**Verification** (`/admin/verification`, maintainer+)

- _Flagged_: items hidden by a report or by 3 failed daily link checks. _Verified OK_ republishes.
- _Due for reverification_: verified more than 92 days ago. They stay public until you act; aim
  to keep this list empty (SC-005).
- _Drafts_: candidates waiting for their first verification, such as the seeded launch catalog.
- _Archive_ removes a resource from publication for good but keeps its history.

**Users** (`/admin/users`, administrator)

- Change roles here. The last administrator can't be removed.
