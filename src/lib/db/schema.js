// Schema and ownership metadata (Phase 2 scaffolding).
// Aligns with ARCHITECTURE.md, REQUIREMENTS.md, and db/migrations/0001_initial_mvp.sql.

import { ENGINE_NAMES } from "../config/constants.js";

export const TABLE_OWNERS = Object.freeze({
  programs: "catalog",
  academic_terms: "catalog",
  subjects: "catalog",
  syllabus_versions: "catalog",
  syllabus_units: "catalog",
  syllabus_topics: "catalog",
  topic_aliases: "catalog",

  sessions: "session_service",
  session_contexts: "session_service",
  personal_notes: "notes_service",

  discovery_runs: ENGINE_NAMES.DISCOVERY,
  discovery_pages: ENGINE_NAMES.DISCOVERY,
  resources: ENGINE_NAMES.DISCOVERY,
  pyq_papers: ENGINE_NAMES.DISCOVERY, // candidate/metadata ownership shared in practice; discovery creates/links, analysis updates statuses per contracts

  analysis_runs: ENGINE_NAMES.AI_ANALYSIS,
  resource_classifications: ENGINE_NAMES.AI_ANALYSIS,
  pyq_questions: ENGINE_NAMES.AI_ANALYSIS,
  pyq_question_topics: ENGINE_NAMES.AI_ANALYSIS,
  pyq_similarity_groups: ENGINE_NAMES.AI_ANALYSIS,
  pyq_similarity_members: ENGINE_NAMES.AI_ANALYSIS,
  topic_pyq_signals: ENGINE_NAMES.AI_ANALYSIS,
  topic_ai_insights: ENGINE_NAMES.AI_ANALYSIS,

  exam_plans: ENGINE_NAMES.SCHEDULING,
  exam_plan_subjects: ENGINE_NAMES.SCHEDULING,
  exam_plan_topics: ENGINE_NAMES.SCHEDULING,
  exam_plan_topic_priority_snapshots: ENGINE_NAMES.SCHEDULING,
  schedule_versions: ENGINE_NAMES.SCHEDULING,
  study_tasks: ENGINE_NAMES.SCHEDULING,

  study_task_events: ENGINE_NAMES.PROGRESS,
  readiness_snapshots: ENGINE_NAMES.PROGRESS,

  ai_conversations: "assistant_service",
  ai_messages: "assistant_service",
  ai_usage_logs: "ai_audit",
});

export const SESSION_SCOPED_TABLES = Object.freeze([
  "sessions",
  "session_contexts",
  "personal_notes",
  "exam_plans",
  "exam_plan_subjects",
  "exam_plan_topics",
  "exam_plan_topic_priority_snapshots",
  "study_tasks",
  "study_task_events",
  "readiness_snapshots",
  "ai_conversations",
  "ai_messages",
  "ai_usage_logs",
]);

export const PROVENANCE_RULES = Object.freeze({
  deterministic_fields: Object.freeze([
    "topic_pyq_signals.frequency_count",
    "topic_pyq_signals.papers_count",
    "readiness_snapshots.*",
    "schedule_versions.*",
    "study_tasks.*",
  ]),
  ai_estimate_fields: Object.freeze([
    "resource_classifications.proposed/confidence",
    "pyq_question_topics.mapping/confidence",
    "topic_ai_insights.*",
  ]),
  never_ai_source_of_truth: Object.freeze([
    "syllabus_*",
    "verified_pyq_frequency",
    "progress_events",
    "task_completion",
    "readiness_calculations",
  ]),
});

export const CACHE_KEY_CONVENTIONS = Object.freeze({
  analysis_reuse: Object.freeze({
    inputs: ["scope_type", "scope_ids/content_hash", "prompt_version", "provider", "model"],
    note: "Reuse analysis outputs only when content and analysis/version inputs are unchanged; invalidate on stale content or syllabus/version changes as applicable.",
  }),
});

export function getTableOwner(table) {
  return TABLE_OWNERS[table] || null;
}

export function isSessionScopedTable(table) {
  return SESSION_SCOPED_TABLES.includes(table);
}
