import { ENGINE_NAMES } from "../../lib/config/constants.js";
import { fail, ok } from "../../lib/contracts/result.js";
import { computeReadiness, deriveTaskStates } from "./readiness.js";

/**
 * Progress Engine contract.
 * Ownership: study_task_events, readiness_snapshots (and progress state as defined).
 * Deterministic only: no AI calls, no schedule generation/reallocation.
 */

function normalizeEvent(input = {}) {
  const event = input.event || input;
  const studyTaskId = event.study_task_id || event.studyTaskId || event.taskId || input.taskId;
  const examPlanId = event.exam_plan_id || event.examPlanId || input.examPlanId;
  const sessionId = event.session_id || event.sessionId || input.sessionId;
  const eventType = event.event_type || event.eventType || input.eventType;
  const effectiveAt = event.effective_at || event.effectiveAt || new Date().toISOString();
  return { study_task_id: studyTaskId, exam_plan_id: examPlanId, session_id: sessionId, event_type: eventType, effective_at: effectiveAt, metadata: event.metadata || null };
}

export const progressEngineContract = Object.freeze({
  name: ENGINE_NAMES.PROGRESS,
  executionModel: "in-process-deterministic",
  owns: Object.freeze(["study_task_events", "readiness_snapshots", "task_progress_state"]),
  mustNot: Object.freeze(["generate_schedule", "call_ai", "alter_analysis"]),

  async recordTaskEvent(input = {}) {
    const normalized = normalizeEvent(input);
    if (!normalized.study_task_id || !normalized.exam_plan_id || !normalized.session_id) {
      return fail("INVALID_INPUT", "study_task_id, exam_plan_id, and session_id are required for a task event.");
    }
    if (!normalized.event_type) {
      return fail("INVALID_INPUT", "event_type is required for a task event.");
    }
    const allowed = new Set(["completed", "reopened", "missed", "created"]);
    if (!allowed.has(normalized.event_type)) {
      return fail("INVALID_INPUT", `Unsupported event_type: ${normalized.event_type}`);
    }
    return ok({ event: normalized });
  },

  async computeReadiness(input = {}) {
    try {
      const result = computeReadiness(input);
      return result.ok ? result : fail(result.error?.code || "READINESS_FAILED", result.error?.message || "Readiness computation failed", result.error?.details);
    } catch (err) {
      return fail("READINESS_FAILED", "Readiness computation failed.", { message: err?.message });
    }
  },

  // Pure helper exposed for deterministic state derivation (non-persisting).
  deriveTaskStates,
});
