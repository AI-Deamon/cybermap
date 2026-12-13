-- T016: audit log (append-only) and anonymous AI query log
-- (data-model.md AuditLog, AIQueryLog).

create table audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor       uuid references users (id),
  action      text not null check (length(action) > 0),
  target_type text not null check (target_type in (
                'resource', 'contribution_project', 'submission', 'report', 'user', 'job')),
  target_id   uuid,
  before      jsonb,
  after       jsonb,
  reason      text,
  created_at  timestamptz not null default now(),
  check (target_type = 'job' or target_id is not null)
);

create index audit_logs_target_idx on audit_logs (target_type, target_id);
create index audit_logs_created_idx on audit_logs (created_at desc);

create trigger audit_logs_append_only before update or delete on audit_logs
  for each row execute function app.forbid_change();

-- FR-022: no user identifier, session ID or IP address is stored. Purged after 90 days.
create table ai_query_log (
  id                  uuid primary key default gen_random_uuid(),
  query_text          text not null,
  response_text       text not null,
  linked_resource_ids uuid[] not null default '{}',
  topic_context       text,
  timestamp           timestamptz not null default now()
);

create index ai_query_log_timestamp_idx on ai_query_log (timestamp);
