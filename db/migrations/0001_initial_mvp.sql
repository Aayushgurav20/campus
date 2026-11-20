-- Campus MVP initial schema (Phase 2 draft, refined)
-- Source of truth: ARCHITECTURE.md §8, REQUIREMENTS.md
-- Draft only: do not apply without Supabase project/credentials and review.
-- Ownership/engine write boundaries are enforced by application contracts and repository modules:
--   catalog/syllabus: read-only to students, maintained via seed/admin workflows
--   sessions/session_contexts, personal_notes, ai_conversations/ai_messages: shared services (session-scoped)
--   discovery_runs/pages/resources/pyq_papers (candidates/metadata): Resource Discovery Engine
--   analysis_runs/resource_classifications/pyq_questions/pyq_question_topics/
--     pyq_similarity_* /topic_pyq_signals/topic_ai_insights: AI Analysis Engine
--   exam_plans/exam_plan_subjects/exam_plan_topics/schedule_versions/study_tasks: Scheduling Engine
--   study_task_events/readiness_snapshots: Progress Engine
--   ai_usage_logs: shared AI audit
-- No Supabase RLS/policies included in this draft yet; session scoping must be enforced server-side.

begin;

create extension if not exists pgcrypto;

-- Shared enums
do $$ begin
  create type resource_type as enum ('PYQ', 'STUDY_MATERIAL', 'PERSONAL_NOTE', 'OTHER');
exception when duplicate_object then null; end $$;

do $$ begin
  create type resource_status as enum ('active', 'inactive', 'pending_review');
exception when duplicate_object then null; end $$;

do $$ begin
  create type classification_status as enum ('proposed', 'auto_applied', 'pending_review', 'accepted', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type run_status as enum ('pending', 'running', 'completed', 'partial', 'failed', 'skipped', 'stale');
exception when duplicate_object then null; end $$;

do $$ begin
  create type text_status as enum ('pending', 'readable', 'partial', 'unreadable', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type analysis_status as enum ('pending', 'processing', 'analysed', 'partial', 'unreadable', 'failed', 'stale');
exception when duplicate_object then null; end $$;

do $$ begin
  create type provenance_kind as enum ('source_backed', 'deterministic_derived', 'ai_estimate', 'manual', 'observed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_type as enum ('study', 'revision');
exception when duplicate_object then null; end $$;

do $$ begin
  create type schedule_trigger as enum ('initial', 'progress_change', 'exam_date_change', 'study_hours_change', 'manual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_event_type as enum ('completed', 'reopened', 'missed', 'created');
exception when duplicate_object then null; end $$;

-- Catalog / syllabus (read-only to students; seeded/maintained)
create table if not exists programs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, -- e.g. BSC_CS, BSC_IT
  name text not null,
  university text not null default 'University of Mumbai',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists academic_terms (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id) on delete cascade,
  semester_no int not null check (semester_no between 1 and 6),
  label text not null,
  sequence_no int not null,
  unique (program_id, semester_no)
);

create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id) on delete cascade,
  academic_term_id uuid not null references academic_terms(id) on delete cascade,
  code text,
  name text not null,
  unique (academic_term_id, name)
);
create index if not exists subjects_program_idx on subjects (program_id);
create index if not exists subjects_term_idx on subjects (academic_term_id);

create table if not exists syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references subjects(id) on delete cascade,
  version_label text not null,
  source_ref text,
  effective_date date,
  status text not null default 'active',
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  unique (subject_id, version_label)
);
create index if not exists syllabus_versions_subject_idx on syllabus_versions (subject_id, is_current);

create table if not exists syllabus_units (
  id uuid primary key default gen_random_uuid(),
  syllabus_version_id uuid not null references syllabus_versions(id) on delete cascade,
  unit_no int not null,
  title text not null,
  unique (syllabus_version_id, unit_no)
);

create table if not exists syllabus_topics (
  id uuid primary key default gen_random_uuid(),
  syllabus_unit_id uuid not null references syllabus_units(id) on delete cascade,
  syllabus_version_id uuid not null references syllabus_versions(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  code text,
  name text not null,
  normalized_name text not null,
  sequence_no int,
  unique (syllabus_version_id, subject_id, normalized_name)
);
create index if not exists syllabus_topics_subject_idx on syllabus_topics (subject_id);
create index if not exists syllabus_topics_version_idx on syllabus_topics (syllabus_version_id);

create table if not exists topic_aliases (
  id uuid primary key default gen_random_uuid(),
  syllabus_topic_id uuid not null references syllabus_topics(id) on delete cascade,
  alias text not null,
  normalized_alias text not null,
  provenance provenance_kind not null default 'manual',
  status text not null default 'accepted', -- accepted | pending | rejected
  created_at timestamptz not null default now(),
  unique (syllabus_topic_id, normalized_alias)
);
create index if not exists topic_aliases_normalized_idx on topic_aliases (normalized_alias);

-- Session/context (shared service; anonymous server-issued sessions)
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text, -- optional hash of session cookie token for lookup/revocation
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz,
  status text not null default 'active'
);
create index if not exists sessions_status_expires_idx on sessions (status, expires_at);

create table if not exists session_contexts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  program_id uuid references programs(id),
  academic_term_id uuid references academic_terms(id),
  selected_subject_ids jsonb not null default '[]'::jsonb,
  selected_topic_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (session_id)
);

-- Resource Discovery Engine owned
create table if not exists discovery_runs (
  id uuid primary key default gen_random_uuid(),
  scope jsonb,
  config_version text,
  status run_status not null default 'pending',
  started_at timestamptz,
  completed_at timestamptz,
  summary jsonb,
  error_summary text,
  created_at timestamptz not null default now()
);
create index if not exists discovery_runs_status_idx on discovery_runs (status, created_at desc);

create table if not exists discovery_pages (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references discovery_runs(id) on delete cascade,
  url text not null,
  section_context jsonb,
  status run_status not null default 'pending',
  skip_reason text,
  visited_at timestamptz,
  unique (run_id, url)
);
create index if not exists discovery_pages_run_idx on discovery_pages (run_id);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references subjects(id),
  applied_type resource_type,
  title text,
  academic_year text,
  source_name text,
  source_url text,
  observed_section jsonb, -- e.g. {"program":"BSc IT"}; preserved for provenance/audit
  observed_labels jsonb,
  access_reference text,
  content_hash text,
  discovery_run_id uuid references discovery_runs(id),
  status resource_status not null default 'pending_review',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  is_active boolean not null default true
);
create unique index if not exists resources_source_url_uidx on resources (source_url) where source_url is not null;
create index if not exists resources_subject_idx on resources (subject_id);
create index if not exists resources_hash_idx on resources (content_hash);
create index if not exists resources_status_active_idx on resources (status, is_active);

create table if not exists pyq_papers (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete set null,
  subject_id uuid references subjects(id),
  paper_year int,
  exam_session text,
  file_hash text,
  text_status text_status not null default 'pending',
  analysis_status analysis_status not null default 'pending',
  analysis_version text,
  stale_reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pyq_papers_subject_idx on pyq_papers (subject_id);
create index if not exists pyq_papers_status_idx on pyq_papers (analysis_status, text_status);

-- AI Analysis Engine owned
create table if not exists analysis_runs (
  id uuid primary key default gen_random_uuid(),
  scope_type text not null, -- pyq | classification | mixed
  scope_ids jsonb,
  content_hash text, -- cache/reuse key input
  prompt_version text,
  provider text,
  model text,
  status run_status not null default 'pending',
  papers_used int default 0,
  papers_failed int default 0,
  token_usage jsonb,
  cost_estimate numeric,
  started_at timestamptz,
  completed_at timestamptz,
  error_code text,
  created_at timestamptz not null default now()
);
create index if not exists analysis_runs_status_idx on analysis_runs (status, created_at desc);
create index if not exists analysis_runs_cache_idx on analysis_runs (scope_type, content_hash, prompt_version, model);

create table if not exists resource_classifications (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references resources(id) on delete cascade,
  run_id uuid references analysis_runs(id) on delete set null,
  observed jsonb, -- preserved original labels/section/url/context
  proposed jsonb, -- applied_subject_id/type/title/academic_year/confidence etc.
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  provenance provenance_kind not null default 'ai_estimate',
  model text,
  prompt_version text,
  threshold_applied numeric,
  status classification_status not null default 'proposed',
  reviewed_by text,
  reviewed_at timestamptz,
  previous_values jsonb,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists resource_classifications_resource_idx on resource_classifications (resource_id, created_at desc);
create index if not exists resource_classifications_status_idx on resource_classifications (status);

create table if not exists pyq_questions (
  id uuid primary key default gen_random_uuid(),
  pyq_paper_id uuid not null references pyq_papers(id) on delete cascade,
  analysis_run_id uuid references analysis_runs(id) on delete set null,
  question_number text,
  question_text text not null,
  page_ref text,
  marks numeric,
  extraction_confidence numeric,
  provenance provenance_kind not null default 'source_backed',
  review_status text,
  created_at timestamptz not null default now()
);
create index if not exists pyq_questions_paper_idx on pyq_questions (pyq_paper_id);

create table if not exists pyq_question_topics (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references pyq_questions(id) on delete cascade,
  syllabus_topic_id uuid references syllabus_topics(id) on delete set null,
  mapping_label text,
  confidence numeric,
  provenance provenance_kind not null default 'ai_estimate',
  accepted_status text not null default 'pending', -- pending | accepted | rejected
  created_at timestamptz not null default now()
);
create index if not exists pyq_question_topics_question_idx on pyq_question_topics (question_id);
create index if not exists pyq_question_topics_topic_idx on pyq_question_topics (syllabus_topic_id);

create table if not exists pyq_similarity_groups (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references subjects(id),
  analysis_run_id uuid references analysis_runs(id) on delete set null,
  label text not null,
  confidence numeric,
  provenance provenance_kind not null default 'ai_estimate',
  created_at timestamptz not null default now()
);

create table if not exists pyq_similarity_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references pyq_similarity_groups(id) on delete cascade,
  question_id uuid not null references pyq_questions(id) on delete cascade,
  unique (group_id, question_id)
);
create index if not exists pyq_similarity_members_question_idx on pyq_similarity_members (question_id);

create table if not exists topic_pyq_signals (
  id uuid primary key default gen_random_uuid(),
  syllabus_topic_id uuid not null references syllabus_topics(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  frequency_count int not null default 0, -- distinct papers by default
  papers_count int not null default 0,
  window_label text, -- e.g. rolling_10y, all
  latest_exam_year int,
  computed_at timestamptz not null default now(),
  provenance provenance_kind not null default 'deterministic_derived',
  unique (syllabus_topic_id, window_label)
);
create index if not exists topic_pyq_signals_subject_idx on topic_pyq_signals (subject_id);

create table if not exists topic_ai_insights (
  id uuid primary key default gen_random_uuid(),
  syllabus_topic_id uuid not null references syllabus_topics(id) on delete cascade,
  analysis_run_id uuid references analysis_runs(id) on delete set null,
  difficulty_estimate numeric,
  estimated_minutes int,
  importance_recommendation numeric,
  confidence numeric,
  provider text,
  model text,
  prompt_version text,
  provenance provenance_kind not null default 'ai_estimate',
  created_at timestamptz not null default now()
);
create index if not exists topic_ai_insights_topic_idx on topic_ai_insights (syllabus_topic_id, created_at desc);

-- Personal notes (shared service; session-scoped; private storage objects only)
create table if not exists personal_notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  subject_id uuid references subjects(id),
  original_filename text not null,
  storage_path text not null unique, -- e.g. notes/{session_id}/{note_id}/{filename}
  mime_type text not null,
  size_bytes bigint not null,
  checksum text,
  uploaded_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists personal_notes_session_idx on personal_notes (session_id, uploaded_at desc);
create index if not exists personal_notes_subject_idx on personal_notes (subject_id);

-- Scheduling Engine owned (session-scoped)
create table if not exists exam_plans (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  name text not null,
  daily_study_hours numeric not null check (daily_study_hours > 0 and daily_study_hours <= 24),
  start_date date,
  revision_ratio numeric not null default 0.2 check (revision_ratio >= 0 and revision_ratio < 1),
  syllabus_version_refs jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists exam_plans_session_idx on exam_plans (session_id, created_at desc);

create table if not exists exam_plan_subjects (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  subject_id uuid not null references subjects(id),
  syllabus_version_id uuid references syllabus_versions(id),
  exam_date date not null,
  unique (exam_plan_id, subject_id)
);
create index if not exists exam_plan_subjects_plan_idx on exam_plan_subjects (exam_plan_id);

create table if not exists exam_plan_topics (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  exam_plan_subject_id uuid not null references exam_plan_subjects(id) on delete cascade,
  syllabus_topic_id uuid references syllabus_topics(id),
  is_canonical boolean not null default true,
  custom_title text,
  estimated_minutes int,
  revision_required boolean not null default false,
  provenance provenance_kind not null default 'manual',
  created_at timestamptz not null default now(),
  check (is_canonical = false or syllabus_topic_id is not null),
  check (is_canonical = true or custom_title is not null)
);
create index if not exists exam_plan_topics_plan_idx on exam_plan_topics (exam_plan_id);
create index if not exists exam_plan_topics_subject_idx on exam_plan_topics (exam_plan_subject_id);
create unique index if not exists exam_plan_topics_canonical_uidx
  on exam_plan_topics (exam_plan_id, exam_plan_subject_id, syllabus_topic_id)
  where syllabus_topic_id is not null;

create table if not exists schedule_versions (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  version_no int not null,
  trigger schedule_trigger not null default 'initial',
  reference_date date not null,
  inputs_snapshot jsonb,
  overflow_summary jsonb,
  created_at timestamptz not null default now(),
  unique (exam_plan_id, version_no)
);
create index if not exists schedule_versions_plan_idx on schedule_versions (exam_plan_id, version_no desc);

create table if not exists study_tasks (
  id uuid primary key default gen_random_uuid(),
  schedule_version_id uuid not null references schedule_versions(id) on delete cascade,
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  exam_plan_subject_id uuid references exam_plan_subjects(id) on delete set null,
  exam_plan_topic_id uuid references exam_plan_topics(id) on delete set null,
  task_type task_type not null default 'study',
  scheduled_date date not null,
  planned_minutes int not null check (planned_minutes > 0),
  priority_snapshot jsonb,
  is_current boolean not null default true
);
create index if not exists study_tasks_plan_date_idx on study_tasks (exam_plan_id, scheduled_date);
create index if not exists study_tasks_session_current_idx on study_tasks (session_id, is_current);

-- Progress Engine owned (append-only events + snapshots)
create table if not exists study_task_events (
  id uuid primary key default gen_random_uuid(),
  study_task_id uuid not null references study_tasks(id) on delete cascade,
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  event_type task_event_type not null,
  effective_at timestamptz not null default now(),
  metadata jsonb
);
create index if not exists study_task_events_task_idx on study_task_events (study_task_id, effective_at);
create index if not exists study_task_events_plan_idx on study_task_events (exam_plan_id, effective_at desc);

create table if not exists readiness_snapshots (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  score numeric,
  components jsonb,
  selected_coverage numeric,
  syllabus_coverage numeric,
  syllabus_version_refs jsonb,
  reference_date date not null,
  computed_at timestamptz not null default now()
);
create index if not exists readiness_snapshots_plan_idx on readiness_snapshots (exam_plan_id, computed_at desc);

-- Assistant (shared service; session/plan-scoped) + AI usage audit
create table if not exists ai_conversations (
  id uuid primary key default gen_random_uuid(),
  exam_plan_id uuid not null references exam_plans(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (exam_plan_id, session_id)
);

create table if not exists ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations(id) on delete cascade,
  session_id uuid not null references sessions(id) on delete cascade,
  role text not null, -- user | assistant | system
  content text not null,
  context_snapshot jsonb,
  provenance provenance_kind,
  provider text,
  model text,
  tokens_in int,
  tokens_out int,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conversation_idx on ai_messages (conversation_id, created_at);

create table if not exists ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  operation text not null,
  engine_or_service text,
  exam_plan_id uuid references exam_plans(id) on delete set null,
  session_id uuid references sessions(id) on delete set null,
  provider text,
  model text,
  tokens_in int,
  tokens_out int,
  latency_ms int,
  status text,
  error_code text,
  estimated_cost numeric,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_logs_created_idx on ai_usage_logs (created_at desc);

commit;
