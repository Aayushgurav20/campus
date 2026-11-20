import { fail } from "../lib/contracts/result.js";
import { schedulingRepository } from "../lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../lib/db/repositories/progress-repository.js";
import { computeAndPersistReadiness } from "./plan-orchestration-service.js";
import { isNonEmptyString, isPositiveNumber, isValidDateString } from "../validation/common.js";

export async function listExamPlans(sessionId) {
  return schedulingRepository.listExamPlans(sessionId);
}

export async function getExamPlan(sessionId, examPlanId) {
  return schedulingRepository.getExamPlan(sessionId, examPlanId);
}

export async function createExamPlan(sessionId, input = {}) {
  if (!isNonEmptyString(input.name || "Exam Plan", { max: 200 })) {
    return fail("INVALID_INPUT", "Plan name is invalid.");
  }
  if (!isPositiveNumber(input.dailyStudyHours ?? input.daily_study_hours, { max: 24 })) {
    return fail("INVALID_INPUT", "dailyStudyHours must be > 0 and <= 24.");
  }
  if ((input.startDate || input.start_date) && !isValidDateString(input.startDate || input.start_date)) {
    return fail("INVALID_INPUT", "startDate must be a valid ISO date string.");
  }
  const revisionRatio = input.revisionRatio ?? input.revision_ratio ?? 0.2;
  if (!Number.isFinite(Number(revisionRatio)) || revisionRatio < 0 || revisionRatio >= 1) {
    return fail("INVALID_INPUT", "revisionRatio must be between 0 (inclusive) and 1 (exclusive).");
  }
  return schedulingRepository.createExamPlan(sessionId, input);
}

export async function listCurrentTasks(sessionId, examPlanId) {
  return schedulingRepository.listCurrentTasks(sessionId, examPlanId);
}

export async function recordTaskEvent(sessionId, examPlanId, input = {}) {
  if (!isNonEmptyString(input.taskId || input.study_task_id, { max: 200 })) {
    return fail("INVALID_INPUT", "taskId is required.");
  }
  if (!isNonEmptyString(input.eventType || input.event_type, { max: 50 })) {
    return fail("INVALID_INPUT", "eventType is required.");
  }
  const payload = {
    study_task_id: input.taskId || input.study_task_id,
    event_type: input.eventType || input.event_type,
    effective_at: input.effectiveAt || input.effective_at,
    metadata: input.metadata || null,
  };
  const appended = await progressRepository.appendTaskEvent(sessionId, examPlanId, payload);
  if (!appended.ok) return appended;
  // Best-effort readiness refresh (deterministic); failure must not block event recording.
  const readiness = await computeAndPersistReadiness(sessionId, examPlanId).catch(() => null);
  return {
    ok: true,
    data: {
      event: appended.data,
      readiness: readiness?.ok ? readiness.data.readiness : null,
    },
  };
}

export async function getLatestReadiness(sessionId, examPlanId) {
  const snapshot = await progressRepository.getLatestReadinessSnapshot(sessionId, examPlanId);
  if (!snapshot.ok) return snapshot;
  if (snapshot.data) {
    return { ok: true, data: { snapshot: snapshot.data, source: "snapshot" } };
  }
  // Compute on-the-fly when no snapshot exists (DB may be configured but no snapshot yet).
  const computed = await computeAndPersistReadiness(sessionId, examPlanId);
  if (!computed.ok) {
    // Preserve "not found/no snapshot" feel only when plan/context missing? return compute error for visibility.
    return computed;
  }
  return { ok: true, data: { readiness: computed.data.readiness, snapshot: computed.data.snapshot, source: "computed" } };
}
