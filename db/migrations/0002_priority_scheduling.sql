-- Phase: Priority-based exam scheduling engine extensions (additive, MVP-safe)
-- Extends 0001 schema for deterministic priority, dependency/difficulty/weakness inputs,
-- Learn/Practice/Revise task typing, and scheduler configuration/explanations.
-- Apply after 0001 in environments that use migrations.

begin;

-- Task types: support Learn/Practice/Revise progression while keeping legacy values.
do $$ begin
  alter type task_type add value if not exists 'learn';
exception when duplicate_object then null; end $$;
do $$ begin
  alter type task_type add value if not exists 'practice';
exception when duplicate_object then null; end $$;
do $$ begin
  alter type task_type add value if not exists 'revise';
exception when duplicate_object then null; end $$;

-- Plan-level scheduler configuration (weights, thresholds, spacing/reserve policies, etc.)
alter table if exists exam_plans
  add column if not exists scheduler_config jsonb not null default '{}'::jsonb;

-- Topic-level scheduling inputs (difficulty/prerequisites/student weakness)
alter table if exists exam_plan_topics
  add column if not exists difficulty smallint not null default 3,
  add column if not exists student_weakness smallint,
  add column if not exists dependency_topic_ids uuid[] not null default '{}'::uuid[];

do $$ begin
  alter table exam_plan_topics
    add constraint exam_plan_topics_difficulty_check
    check (difficulty between 1 and 5);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table exam_plan_topics
    add constraint exam_plan_topics_student_weakness_check
    check (student_weakness is null or (student_weakness between 0 and 100));
exception when duplicate_object then null; end $$;

create index if not exists exam_plan_topics_dependencies_gin_idx
  on exam_plan_topics using gin (dependency_topic_ids);

-- Optional explicit priority snapshots for explainability/audit (Scheduling-owned, deterministic).
create table if not exists exam_plan_topic_priority_snapshots (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  schedule_version_id uuid references schedule_versions(id) on delete cascade,
  exam_plan_topic_id uuid not null references exam_plan_topics(id) on delete cascade,
  score_total numeric not null check (score_total >= 0 and score_total <= 100),
  band text not null check (band in ('P1', 'P2', 'P3')),
  weights jsonb not null default '{}'::jsonb,
  thresholds jsonb not null default '{}'::jsonb,
  factors jsonb not null default '{}'::jsonb,
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  reliability text,
  computed_at timestamptz not null default now(),
  reference_date date
);

create index if not exists exam_plan_topic_priority_snapshots_plan_idx
  on exam_plan_topic_priority_snapshots (exam_plan_id, computed_at desc);
create index if not exists exam_plan_topic_priority_snapshots_topic_idx
  on exam_plan_topic_priority_snapshots (exam_plan_topic_id, computed_at desc);
create index if not exists exam_plan_topic_priority_snapshots_version_idx
  on exam_plan_topic_priority_snapshots (schedule_version_id);

commit;
