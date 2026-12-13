-- T012: three-tier taxonomy — Domain → Topic → Subtopic (data-model.md Domain, Topic,
-- Subtopic, TopicPrerequisite, SubtopicRelation). Domains are flat: no parent domain.

create schema if not exists app;

create table domains (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(trim(name)) > 0),
  description text not null default '',
  topic_count integer not null default 0 check (topic_count >= 0),
  sort_order  integer not null default 0,
  name_tsv    tsvector generated always as (
                to_tsvector('english', name || ' ' || description)) stored
);

create table topics (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(trim(name)) > 0),
  domain_id      uuid not null references domains (id),
  description    text not null default '',
  subtopic_count integer not null default 0 check (subtopic_count >= 0),
  resource_count integer not null default 0 check (resource_count >= 0),
  name_tsv       tsvector generated always as (
                   to_tsvector('english', name || ' ' || description)) stored,
  unique (domain_id, name)
);

create table subtopics (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) > 0),
  topic_id        uuid not null references topics (id),
  description     text not null default '',
  example_payload text,
  name_tsv        tsvector generated always as (
                    to_tsvector('english', name || ' ' || description)) stored,
  unique (topic_id, name)
);

create table topic_prerequisites (
  topic_id              uuid not null references topics (id),
  prerequisite_topic_id uuid not null references topics (id),
  primary key (topic_id, prerequisite_topic_id),
  check (topic_id <> prerequisite_topic_id)
);

-- Undirected; stored once with a < b.
create table subtopic_relations (
  subtopic_a_id uuid not null references subtopics (id),
  subtopic_b_id uuid not null references subtopics (id),
  primary key (subtopic_a_id, subtopic_b_id),
  check (subtopic_a_id < subtopic_b_id)
);

create index topics_domain_idx on topics (domain_id);
create index subtopics_topic_idx on subtopics (topic_id);
create index domains_name_tsv_idx on domains using gin (name_tsv);
create index topics_name_tsv_idx on topics using gin (name_tsv);
create index subtopics_name_tsv_idx on subtopics using gin (name_tsv);

-- Keep Domain.topic_count and Topic.subtopic_count in step.
create function app.sync_topic_count() returns trigger language plpgsql as $$
begin
  update domains d set topic_count = (select count(*) from topics t where t.domain_id = d.id)
  where d.id in (coalesce(new.domain_id, old.domain_id), coalesce(old.domain_id, new.domain_id));
  return null;
end $$;

create trigger topics_count_trg after insert or delete or update of domain_id on topics
  for each row execute function app.sync_topic_count();

create function app.sync_subtopic_count() returns trigger language plpgsql as $$
begin
  update topics t set subtopic_count = (select count(*) from subtopics s where s.topic_id = t.id)
  where t.id in (coalesce(new.topic_id, old.topic_id), coalesce(old.topic_id, new.topic_id));
  return null;
end $$;

create trigger subtopics_count_trg after insert or delete or update of topic_id on subtopics
  for each row execute function app.sync_subtopic_count();
