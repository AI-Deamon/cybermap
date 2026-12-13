-- T017: Row Level Security. These policies protect the Supabase Data API (anon key).
-- The server connects as the table owner and enforces roles in code (src/lib/auth),
-- so RLS is defence in depth: anonymous and signed-in clients can read only what is
-- public or their own, and can write nothing directly.

-- Map the Supabase auth user to our users row, and check role rank.
create function app.current_user_id() returns uuid language sql stable security definer
  set search_path = public as $$
  select id from users where supabase_user_id = auth.uid()::text
$$;

create function app.has_role(min_role text) returns boolean language sql stable security definer
  set search_path = public as $$
  select coalesce((
    select r.rank >= (select rank from roles where name = min_role)
    from users u join roles r on r.id = u.role_id
    where u.supabase_user_id = auth.uid()::text), false)
$$;

grant usage on schema app to anon, authenticated;
grant execute on function app.current_user_id(), app.has_role(text) to anon, authenticated;

alter table domains enable row level security;
alter table topics enable row level security;
alter table subtopics enable row level security;
alter table topic_prerequisites enable row level security;
alter table subtopic_relations enable row level security;
alter table roles enable row level security;
alter table permissions enable row level security;
alter table users enable row level security;
alter table resources enable row level security;
alter table resource_topics enable row level security;
alter table contribution_projects enable row level security;
alter table submissions enable row level security;
alter table resource_reports enable row level security;
alter table verification_history enable row level security;
alter table audit_logs enable row level security;
alter table ai_query_log enable row level security;

-- Taxonomy is public.
create policy domains_read on domains for select to anon, authenticated using (true);
create policy topics_read on topics for select to anon, authenticated using (true);
create policy subtopics_read on subtopics for select to anon, authenticated using (true);
create policy topic_prereq_read on topic_prerequisites for select to anon, authenticated using (true);
create policy subtopic_rel_read on subtopic_relations for select to anon, authenticated using (true);
create policy roles_read on roles for select to authenticated using (true);
create policy permissions_read on permissions for select to authenticated using (true);

-- Users: own row; reviewers and above see everyone (needed for queues and audit).
create policy users_read_own on users for select to authenticated
  using (supabase_user_id = auth.uid()::text or app.has_role('reviewer'));

-- Catalog: only published rows are public (FR-016); maintainers see every state.
create policy resources_read on resources for select to anon, authenticated
  using (status = 'published' or app.has_role('reviewer'));
create policy resource_topics_read on resource_topics for select to anon, authenticated
  using (exists (select 1 from resources r where r.id = resource_id
                 and (r.status = 'published' or app.has_role('reviewer'))));
create policy projects_read on contribution_projects for select to anon, authenticated
  using (status = 'published' or app.has_role('reviewer'));

-- Submissions: submitter sees own (including review notes); reviewers see all.
create policy submissions_read on submissions for select to authenticated
  using (submitter = app.current_user_id() or app.has_role('reviewer'));

-- Moderation data: reviewers and above only.
create policy reports_read on resource_reports for select to authenticated using (app.has_role('reviewer'));
create policy verification_read on verification_history for select to authenticated using (app.has_role('reviewer'));
create policy audit_read on audit_logs for select to authenticated using (app.has_role('reviewer'));

-- ai_query_log: no policies at all, so no client role can read or write it.
-- No insert/update/delete policies exist on any table: every write goes through the
-- server, which uses the owner connection and checks roles itself.
