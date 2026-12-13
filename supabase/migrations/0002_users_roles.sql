-- T013: users and roles (data-model.md User, Role, Permission). Four roles; anonymous
-- visitors have no account and use Supabase's built-in `anon` database role.

create table permissions (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  description text not null default ''
);

create table roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique
                check (name in ('community_member', 'reviewer', 'maintainer', 'administrator')),
  rank        integer not null unique,
  permissions jsonb not null default '[]'::jsonb,
  is_system   boolean not null default true
);

create table users (
  id               uuid primary key default gen_random_uuid(),
  supabase_user_id text not null unique,
  github_username  text,
  role_id          uuid not null references roles (id),
  created_at       timestamptz not null default now()
);

create index users_role_idx on users (role_id);

insert into permissions (code, description) values
  ('submission.create', 'Submit a resource for review'),
  ('submission.review', 'Approve or reject submissions'),
  ('report.resolve', 'Resolve resource reports'),
  ('resource.verify', 'Verify, flag and archive resources and contribution projects'),
  ('role.change', 'Change user roles');

-- Higher roles include every capability of lower ones.
insert into roles (name, rank, permissions) values
  ('community_member', 1, '["submission.create"]'),
  ('reviewer', 2, '["submission.create","submission.review","report.resolve"]'),
  ('maintainer', 3, '["submission.create","submission.review","report.resolve","resource.verify"]'),
  ('administrator', 4, '["submission.create","submission.review","report.resolve","resource.verify","role.change"]');
