import { fail, ok } from "../lib/contracts/result.js";
import { schedulingRepository } from "../lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../lib/db/repositories/progress-repository.js";
import { catalogRepository } from "../lib/db/repositories/catalog-repository.js";
import { computeAndPersistReadiness, generateAndPersistSchedule } from "./plan-orchestration-service.js";
import { progressEngineContract } from "../engines/progress/contract.js";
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

  const subjectsInput = Array.isArray(input.subjects) ? input.subjects : [];
  if (subjectsInput.length > 0) {
    for (const s of subjectsInput) {
      const subjectId = s.subjectId || s.subject_id;
      const examDate = s.examDate || s.exam_date;
      if (!isNonEmptyString(subjectId, { max: 200 })) {
        return fail("INVALID_INPUT", "Each selected subject must include a subjectId.");
      }
      if (!isValidDateString(examDate)) {
        return fail("INVALID_INPUT", "Each selected subject must include a valid exam date.");
      }
    }
  }

  const created = await schedulingRepository.createExamPlan(sessionId, {
    ...input,
    scheduler_config: input.schedulerConfig || input.scheduler_config || {},
  });
  if (!created.ok) return created;

  let plan = created.data;
  let attachedSubjects = [];
  let attachedTopicsCount = 0;
  const warnings = [];

  if (subjectsInput.length > 0) {
    const subjectRows = [];
    const subjectMeta = [];
    for (const s of subjectsInput) {
      const subjectId = s.subjectId || s.subject_id;
      const examDate = s.examDate || s.exam_date;
      const versionRes = await catalogRepository.getSyllabusVersion(subjectId, { currentOnly: true });
      if (!versionRes.ok) return versionRes;
      const syllabusVersionId = versionRes.data?.id || null;
      if (!syllabusVersionId) {
        warnings.push({ subjectId, code: "NO_SYLLABUS_VERSION", message: "No current syllabus version found for a selected subject." });
      }
      subjectRows.push({
        subject_id: subjectId,
        syllabus_version_id: syllabusVersionId,
        exam_date: examDate,
      });
      subjectMeta.push({ subjectId, syllabusVersionId });
    }

    const addedSubjects = await schedulingRepository.addExamPlanSubjects(sessionId, plan.id, subjectRows);
    if (!addedSubjects.ok) return addedSubjects;
    attachedSubjects = addedSubjects.data || [];

    const topicsToInsert = [];
    for (let i = 0; i < attachedSubjects.length; i += 1) {
      const planSubject = attachedSubjects[i];
      const meta = subjectMeta[i] || {};
      if (!meta.syllabusVersionId) continue;
      const topicsRes = await catalogRepository.listCanonicalTopics(meta.subjectId, meta.syllabusVersionId);
      if (!topicsRes.ok) return topicsRes;
      const canonicalTopics = Array.isArray(topicsRes.data) ? topicsRes.data : [];
      for (const t of canonicalTopics) {
        topicsToInsert.push({
          exam_plan_subject_id: planSubject.id,
          syllabus_topic_id: t.id,
          is_canonical: true,
          revision_required: true,
          provenance: "source_backed",
          difficulty: 3,
          student_weakness: null,
          dependency_topic_ids: [],
          estimated_minutes: t.estimated_minutes ?? t.estimatedMinutes ?? null,
        });
      }
    }
    if (topicsToInsert.length > 0) {
      const addedTopics = await schedulingRepository.addExamPlanTopics(sessionId, plan.id, topicsToInsert);
      if (!addedTopics.ok) return addedTopics;
      attachedTopicsCount = Array.isArray(addedTopics.data) ? addedTopics.data.length : 0;
    }
  }

  const full = await schedulingRepository.getExamPlan(sessionId, plan.id);
  if (full.ok && full.data) plan = full.data;

  return ok({
    ...plan,
    attachedSubjectsCount: attachedSubjects.length,
    attachedTopicsCount,
    warnings,
  });
}

export async function listCurrentTasks(sessionId, examPlanId) {
  const tasksRes = await schedulingRepository.listCurrentTasks(sessionId, examPlanId);
  if (!tasksRes.ok) return tasksRes;
  const tasks = Array.isArray(tasksRes.data) ? tasksRes.data : [];
  if (!tasks.length) return tasksRes;
  const eventsRes = await progressRepository.listTaskEvents(sessionId, examPlanId).catch(() => null);
  const events = eventsRes?.ok && Array.isArray(eventsRes.data) ? eventsRes.data : [];
  const derived = progressEngineContract.deriveTaskStates
    ? progressEngineContract.deriveTaskStates(tasks, events)
    : tasks;
  return { ok: true, data: derived };
}

export async function recordTaskEvent(sessionId, examPlanId, input = {}) {
  if (!isNonEmptyString(input.taskId || input.study_task_id, { max: 200 })) {
    return fail("INVALID_INPUT", "taskId is required.");
  }
  if (!isNonEmptyString(input.eventType || input.event_type, { max: 50 })) {
    return fail("INVALID_INPUT", "eventType is required.");
  }
  const eventType = String(input.eventType || input.event_type).toLowerCase();
  const payload = {
    study_task_id: input.taskId || input.study_task_id,
    event_type: eventType,
    effective_at: input.effectiveAt || input.effective_at,
    metadata: input.metadata || null,
  };
  const appended = await progressRepository.appendTaskEvent(sessionId, examPlanId, payload);
  if (!appended.ok) return appended;

  // Adaptive rescheduling (deterministic, best-effort): progress-affecting events
  // should redistribute unfinished future work using actual records.
  let schedule = null;
  if (["completed", "missed", "reopened"].includes(eventType)) {
    schedule = await generateAndPersistSchedule(sessionId, examPlanId, {
      trigger: "progress_change",
      referenceDate: input.referenceDate || input.reference_date || undefined,
    }).catch(() => null);
  }

  // Best-effort readiness refresh (deterministic); failure must not block event recording.
  let readinessResult = null;
  if (schedule?.ok && schedule.data?.readiness) {
    readinessResult = { ok: true, data: { readiness: schedule.data.readiness, dashboard: schedule.data.dashboard } };
  } else {
    readinessResult = await computeAndPersistReadiness(sessionId, examPlanId).catch(() => null);
  }

  return {
    ok: true,
    data: {
      event: appended.data,
      schedule: schedule?.ok ? { scheduleVersion: schedule.data.scheduleVersion, overflow: schedule.data.overflow, dashboard: schedule.data.dashboard } : null,
      readiness: readinessResult?.ok ? readinessResult.data.readiness : null,
      dashboard: readinessResult?.ok ? (readinessResult.data.dashboard || schedule?.data?.dashboard || null) : (schedule?.data?.dashboard || null),
      scheduleError: schedule && !schedule.ok ? schedule.error : null,
    },
  };
}

export async function getLatestReadiness(sessionId, examPlanId) {
  const snapshot = await progressRepository.getLatestReadinessSnapshot(sessionId, examPlanId);
  if (!snapshot.ok) return snapshot;
  if (snapshot.data) {
    // Also compute dashboard summary from current stored state for UI (best-effort).
    const computed = await computeAndPersistReadiness(sessionId, examPlanId).catch(() => null);
    return {
      ok: true,
      data: {
        snapshot: snapshot.data,
        readiness: computed?.ok ? computed.data.readiness : null,
        dashboard: computed?.ok ? computed.data.dashboard : null,
        source: "snapshot",
      },
    };
  }
  // Compute on-the-fly when no snapshot exists (DB may be configured but no snapshot yet).
  const computed = await computeAndPersistReadiness(sessionId, examPlanId);
  if (!computed.ok) {
    return computed;
  }
  return { ok: true, data: { readiness: computed.data.readiness, dashboard: computed.data.dashboard || null, snapshot: computed.data.snapshot, source: "computed" } };
}

function mergePlanMeta(existingRefs, metaPatch = {}) {
  const base = existingRefs && typeof existingRefs === "object" && !Array.isArray(existingRefs) ? { ...existingRefs } : {};
  const prevMeta = base.meta && typeof base.meta === "object" && !Array.isArray(base.meta) ? base.meta : {};
  base.meta = { ...prevMeta, ...metaPatch };
  return base;
}

export async function updateExamPlanStatus(sessionId, examPlanId, status) {
  if (!isNonEmptyString(examPlanId, { max: 200 })) return fail("INVALID_INPUT", "planId is required.");
  const normalized = String(status || "").toLowerCase();
  if (normalized !== "completed" && normalized !== "active") {
    return fail("INVALID_INPUT", "status must be 'completed' or 'active'.");
  }
  const current = await schedulingRepository.getExamPlan(sessionId, examPlanId);
  if (!current.ok) return current;
  if (!current.data) return fail("NOT_FOUND", "Exam plan not found.");
  const syllabus_version_refs = mergePlanMeta(current.data.syllabus_version_refs, {
    plan_status: normalized,
    completed_at: normalized === "completed" ? new Date().toISOString() : null,
  });
  const updated = await schedulingRepository.updateExamPlan(sessionId, examPlanId, { syllabus_version_refs });
  if (!updated.ok) return updated;
  if (!updated.data) return fail("NOT_FOUND", "Exam plan not found.");
  return updated;
}

export async function deleteExamPlan(sessionId, examPlanId) {
  if (!isNonEmptyString(examPlanId, { max: 200 })) return fail("INVALID_INPUT", "planId is required.");
  const deleted = await schedulingRepository.deleteExamPlan(sessionId, examPlanId);
  if (!deleted.ok) return deleted;
  if (!deleted.data) return fail("NOT_FOUND", "Exam plan not found.");
  return { ok: true, data: { id: examPlanId, deleted: true } };
}
