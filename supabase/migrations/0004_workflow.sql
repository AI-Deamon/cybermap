-- T015: submissions, resource reports, verification history
-- (data-model.md Submission, ResourceReport, VerificationRecord).

create table submissions (
  id                  uuid primary key default gen_random_uuid(),
  submitter           uuid not null references users (id),
  title               text not null check (length(trim(title)) > 0),
  url                 text not null check (url ~ '^https?://'),
  description         text not null default '',
  learning_outcome    text not null default '',
  resource_type       text not null,
  skill_level         text not null,
  access_requirements text not null default 'none',
  free_access_status  text not null,
  citation            text not null check (length(trim(citation)) > 0),
  domain_id           uuid references domains (id),
  topic_id            uuid references topics (id),
  status              text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_notes        text,
  reviewer            uuid references users (id),
  submitted_at        timestamptz not null default now(),
  reviewed_at         timestamptz,
  -- FR-024: a rejection needs notes.
  constraint submissions_reject_needs_notes check (
    status <> 'rejected' or length(trim(coalesce(review_notes, ''))) > 0)
);

create index submissions_status_idx on submissions (status, submitted_at);
create index submissions_submitter_idx on submissions (submitter);
-- At most one approved submission per URL.
create unique index submissions_one_approved_url on submissions (url) where status = 'approved';

create table resource_reports (
  id                uuid primary key default gen_random_uuid(),
  resource_id       uuid not null references resources (id),
  reason            text not null check (reason in ('broken', 'unsafe', 'misleading', 'paywalled', 'other')),
  details           text check (details is null or length(details) <= 1000),
  reporter          uuid references users (id),
  reporter_key_hash text,
  status            text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  resolution_notes  text,
  created_at        timestamptz not null default now(),
  -- Anonymous reports carry a key hash for rate limiting; signed-in ones carry the user.
  check (reporter is not null or reporter_key_hash is not null)
);

create index resource_reports_rate_idx on resource_reports (reporter_key_hash, created_at);
create index resource_reports_reporter_rate_idx on resource_reports (reporter, created_at);
create index resource_reports_status_idx on resource_reports (status, created_at);

create table verification_history (
  id                      uuid primary key default gen_random_uuid(),
  resource_id             uuid references resources (id),
  contribution_project_id uuid references contribution_projects (id),
  source                  text not null check (source in ('manual', 'automated')),
  verifier                uuid references users (id),
  verified_at             timestamptz not null default now(),
  result                  text not null check (result in ('pass', 'fail', 'needs_update')),
  notes                   text,
  created_at              timestamptz not null default now(),
  check ((resource_id is null) <> (contribution_project_id is null)),
  check (source = 'automated' or verifier is not null)
);

create index verification_history_resource_idx on verification_history (resource_id, verified_at);
create index verification_history_project_idx on verification_history (contribution_project_id, verified_at);

-- Append-only, even for the table owner.
create function app.forbid_change() returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

create trigger verification_history_append_only before update or delete on verification_history
  for each row execute function app.forbid_change();
