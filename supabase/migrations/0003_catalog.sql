-- T014: catalog — resources, resource_topics, contribution_projects
-- (data-model.md Resource, ResourceTopic, ContributionProject).

create table resources (
  id                         uuid primary key default gen_random_uuid(),
  title                      text not null check (length(trim(title)) > 0),
  url                        text not null unique check (url ~ '^https?://'),
  description                text not null default '',
  learning_outcome           text not null default '',
  resource_type              text not null check (resource_type in (
                               'tutorial', 'documentation', 'blog', 'research', 'writeup',
                               'advisory', 'ctf', 'lab', 'vulnerable-app', 'tool', 'repo',
                               'video', 'learning-path')),
  skill_level                text not null check (skill_level in ('beginner', 'intermediate', 'advanced')),
  access_requirements        text not null default 'none'
                               check (access_requirements in ('none', 'free-registration', 'institution-affiliation')),
  free_access_status         text not null check (free_access_status in (
                               'free', 'free-with-registration', 'free-with-limitations', 'paid', 'unknown')),
  status                     text not null default 'draft'
                               check (status in ('draft', 'published', 'flagged', 'archived')),
  last_verified              date,
  verifier                   uuid references users (id),
  last_checked               timestamptz,
  last_check_result          text check (last_check_result in ('pass', 'fail')),
  consecutive_check_failures integer not null default 0 check (consecutive_check_failures >= 0),
  citation                   text not null default '',
  search_vector              tsvector generated always as (
                               setweight(to_tsvector('english', title), 'A') ||
                               setweight(to_tsvector('english', description), 'B') ||
                               setweight(to_tsvector('english', learning_outcome), 'C')) stored,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  -- FR-008, SC-006: only free resources may be public.
  constraint resources_publish_free_only check (
    status <> 'published'
    or free_access_status in ('free', 'free-with-registration', 'free-with-limitations'))
);

create table resource_topics (
  resource_id uuid not null references resources (id),
  topic_id    uuid not null references topics (id),
  is_primary  boolean not null default false,
  primary key (resource_id, topic_id)
);

-- At most one primary topic per resource.
create unique index resource_topics_one_primary on resource_topics (resource_id) where is_primary;
create index resource_topics_topic_idx on resource_topics (topic_id);
create index resources_status_idx on resources (status);
create index resources_last_verified_idx on resources (last_verified);
create index resources_last_checked_idx on resources (last_checked nulls first);
create index resources_search_idx on resources using gin (search_vector);

create table contribution_projects (
  id                         uuid primary key default gen_random_uuid(),
  name                       text not null check (length(trim(name)) > 0),
  description                text not null default '',
  repo_url                   text not null unique check (repo_url ~ '^https?://'),
  difficulty                 text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  language                   text,
  contribution_guide_url     text check (contribution_guide_url is null or contribution_guide_url ~ '^https?://'),
  status                     text not null default 'draft'
                               check (status in ('draft', 'published', 'flagged', 'archived')),
  last_verified              date,
  verifier                   uuid references users (id),
  last_checked               timestamptz,
  last_check_result          text check (last_check_result in ('pass', 'fail')),
  consecutive_check_failures integer not null default 0 check (consecutive_check_failures >= 0),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

create index contribution_projects_status_difficulty_idx on contribution_projects (status, difficulty);
create index contribution_projects_last_checked_idx on contribution_projects (last_checked nulls first);
create index contribution_projects_last_verified_idx on contribution_projects (last_verified);

create function app.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger resources_touch before update on resources
  for each row execute function app.touch_updated_at();
create trigger contribution_projects_touch before update on contribution_projects
  for each row execute function app.touch_updated_at();

-- Topic.resource_count = number of *published* resources linked to the topic.
create function app.recount_topic_resources(p_topic uuid) returns void language sql as $$
  update topics set resource_count = (
    select count(*) from resource_topics rt join resources r on r.id = rt.resource_id
    where rt.topic_id = p_topic and r.status = 'published')
  where id = p_topic;
$$;

create function app.sync_resource_count_from_link() returns trigger language plpgsql as $$
begin
  perform app.recount_topic_resources(coalesce(new.topic_id, old.topic_id));
  if tg_op = 'UPDATE' and new.topic_id <> old.topic_id then
    perform app.recount_topic_resources(old.topic_id);
  end if;
  return null;
end $$;

create trigger resource_topics_count_trg after insert or delete or update on resource_topics
  for each row execute function app.sync_resource_count_from_link();

create function app.sync_resource_count_from_status() returns trigger language plpgsql as $$
declare t uuid;
begin
  if new.status is distinct from old.status then
    for t in select topic_id from resource_topics where resource_id = new.id loop
      perform app.recount_topic_resources(t);
    end loop;
  end if;
  return null;
end $$;

create trigger resources_status_count_trg after update of status on resources
  for each row execute function app.sync_resource_count_from_status();
