import { fail } from "../lib/contracts/result.js";
import { schedulingRepository } from "../lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../lib/db/repositories/progress-repository.js";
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
  return progressRepository.appendTaskEvent(sessionId, examPlanId, payload);
}

export async function getLatestReadiness(sessionId, examPlanId) {
  return progressRepository.getLatestReadinessSnapshot(sessionId, examPlanId);
}
