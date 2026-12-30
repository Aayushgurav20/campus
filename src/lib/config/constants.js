/**
 * Shared constants and documented defaults (Phase 1 scaffolding).
 * Values are defaults/placeholders; finalize during implementation as approved.
 */

export const PROGRAMS = Object.freeze({
  BSC_CS: "BSc CS",
  BSC_IT: "BSc IT",
});

export const SUPPORTED_PROGRAMS = Object.freeze([PROGRAMS.BSC_CS, PROGRAMS.BSC_IT]);

export const SEMESTERS = Object.freeze([1, 2, 3, 4, 5, 6]);

export const RESOURCE_TYPES = Object.freeze({
  PYQ: "PYQ",
  STUDY_MATERIAL: "STUDY_MATERIAL",
  PERSONAL_NOTE: "PERSONAL_NOTE",
  OTHER: "OTHER",
});

export const PROVENANCE = Object.freeze({
  SOURCE_BACKED: "source_backed",
  DETERMINISTIC_DERIVED: "deterministic_derived",
  AI_ESTIMATE: "ai_estimate",
  MANUAL: "manual",
  OBSERVED: "observed",
});

export const CLASSIFICATION_STATUS = Object.freeze({
  PROPOSED: "proposed",
  AUTO_APPLIED: "auto_applied",
  PENDING_REVIEW: "pending_review",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
});

export const RUN_STATUS = Object.freeze({
  PENDING: "pending",
  RUNNING: "running",
  COMPLETED: "completed",
  PARTIAL: "partial",
  FAILED: "failed",
  SKIPPED: "skipped",
  UNREADABLE: "unreadable",
  STALE: "stale",
});

export const TASK_TYPES = Object.freeze({
  STUDY: "study",
  REVISION: "revision",
});

export const TASK_STATUS = Object.freeze({
  PENDING: "pending",
  COMPLETED: "completed",
  MISSED: "missed",
});

export const SCHEDULE_TRIGGERS = Object.freeze({
  INITIAL: "initial",
  PROGRESS_CHANGE: "progress_change",
  EXAM_DATE_CHANGE: "exam_date_change",
  STUDY_HOURS_CHANGE: "study_hours_change",
  MANUAL: "manual",
});

export const PERSONAL_NOTE_LIMITS = Object.freeze({
  MAX_BYTES: 200 * 1024 * 1024, // requested: any file up to 200 MB
  ALLOWED_MIME_TYPES: Object.freeze([
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/json",
  ]),
  ALLOWED_EXTENSIONS: Object.freeze([
    ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".md", ".csv", ".json",
    ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
  ]),
});

export const SCHEDULING_DEFAULTS = Object.freeze({
  BLOCK_MIN_MINUTES: 30,
  BLOCK_MAX_MINUTES: 120,
  REVISION_RATIO: 0.2,
  HIGH_PRIORITY_TOP_FRACTION: 1 / 3,
});

export const READINESS_WEIGHTS = Object.freeze({
  HIGH_PRIORITY_COMPLETION: 0.4,
  SYLLABUS_COVERAGE: 0.3,
  REVISION_STATUS: 0.15,
  TIME_FEASIBILITY: 0.15,
});

export const FREQUENCY_DEFAULTS = Object.freeze({
  // Default proposed; confirm before implementation/analysis logic finalization.
  ROLLING_WINDOW_YEARS: 10,
  COUNTING_METHOD: "distinct_papers",
});

export const ENGINE_NAMES = Object.freeze({
  DISCOVERY: "resource_discovery",
  AI_ANALYSIS: "ai_analysis",
  SCHEDULING: "scheduling",
  PROGRESS: "progress",
});
