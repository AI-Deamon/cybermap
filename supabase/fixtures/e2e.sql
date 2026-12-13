-- E2E TEST FIXTURES ONLY. Loaded when E2E_FIXTURES=1 (in-process PGlite), never in production.
-- Publishes the draft seed resources and projects so browser tests have data, and creates
-- test users for each role.

insert into users (supabase_user_id, github_username, role_id)
select v.sid, v.handle, r.id
from (values
  ('00000000-0000-4000-8000-000000000001', 'e2e-member', 'community_member'),
  ('00000000-0000-4000-8000-000000000002', 'e2e-reviewer', 'reviewer'),
  ('00000000-0000-4000-8000-000000000003', 'e2e-maintainer', 'maintainer'),
  ('00000000-0000-4000-8000-000000000004', 'e2e-admin', 'administrator')
) as v(sid, handle, role)
join roles r on r.name = v.role
on conflict (supabase_user_id) do nothing;

update resources set
  status = 'published',
  last_verified = current_date,
  verifier = (select id from users where github_username = 'e2e-maintainer')
where status = 'draft';

-- One resource whose last automated check failed, to exercise the FR-006 warning.
update resources set last_check_result = 'fail', consecutive_check_failures = 1, last_checked = now()
where url = 'https://cryptopals.com/';

update contribution_projects set
  status = 'published',
  last_verified = current_date,
  verifier = (select id from users where github_username = 'e2e-maintainer')
where status = 'draft';
