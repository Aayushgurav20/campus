// Scheduling Engine repository (deterministic; session-scoped plan/schedule ownership).
import { ENGINE_NAMES } from "../../config/constants.js";
import { fail } from "../../contracts/result.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { assertPlanScope, assertSessionScope } from "../scoping.js";

export const schedulingRepository = Object.freeze({
  owner: ENGINE_NAMES.SCHEDULING,
  sessionScoped: true,

  async createExamPlan(sessionId, plan = {}) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      session_id: sessionId,
      name: plan.name || "Exam Plan",
      daily_study_hours: plan.daily_study_hours ?? plan.dailyStudyHours,
      start_date: plan.start_date ?? plan.startDate ?? null,
      revision_ratio: plan.revision_ratio ?? plan.revisionRatio ?? 0.2,
      syllabus_version_refs: plan.syllabus_version_refs ?? plan.syllabusVersionRefs ?? null,
    };
    const result = await db.data.from("exam_plans").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async listExamPlans(sessionId) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("exam_plans")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });
    return fromSupabase(result);
  },

  async getExamPlan(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("exam_plans")
      .select("*, exam_plan_subjects(*), exam_plan_topics(*)")
      .eq("session_id", sessionId)
      .eq("id", examPlanId)
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async addExamPlanSubjects(sessionId, examPlanId, subjects = []) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    if (!Array.isArray(subjects) || subjects.length === 0) return fail("INVALID_INPUT", "subjects array is required.");
    const rows = subjects.map((s) => ({
      exam_plan_id: examPlanId,
      session_id: sessionId,
      subject_id: s.subject_id ?? s.subjectId,
      syllabus_version_id: s.syllabus_version_id ?? s.syllabusVersionId ?? null,
      exam_date: s.exam_date ?? s.examDate,
    }));
    const result = await db.data.from("exam_plan_subjects").insert(rows).select("*");
    return fromSupabase(result);
  },

  async addExamPlanTopics(sessionId, examPlanId, topics = []) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    if (!Array.isArray(topics) || topics.length === 0) return fail("INVALID_INPUT", "topics array is required.");
    const rows = topics.map((t) => ({
      exam_plan_id: examPlanId,
      session_id: sessionId,
      exam_plan_subject_id: t.exam_plan_subject_id ?? t.examPlanSubjectId,
      syllabus_topic_id: t.syllabus_topic_id ?? t.syllabusTopicId ?? null,
      is_canonical: t.is_canonical ?? t.isCanonical ?? true,
      custom_title: t.custom_title ?? t.customTitle ?? null,
      estimated_minutes: t.estimated_minutes ?? t.estimatedMinutes ?? null,
      revision_required: t.revision_required ?? t.revisionRequired ?? false,
      provenance: t.provenance || "manual",
    }));
    const result = await db.data.from("exam_plan_topics").insert(rows).select("*");
    return fromSupabase(result);
  },

  async createScheduleVersion(sessionId, examPlanId, version = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      exam_plan_id: examPlanId,
      version_no: version.version_no ?? version.versionNo,
      trigger: version.trigger || "initial",
      reference_date: version.reference_date ?? version.referenceDate,
      inputs_snapshot: version.inputs_snapshot ?? version.inputsSnapshot ?? null,
      overflow_summary: version.overflow_summary ?? version.overflowSummary ?? null,
    };
    const result = await db.data.from("schedule_versions").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async replaceCurrentTasks(sessionId, examPlanId, tasks = [], { scheduleVersionId } = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    // Mark previous current tasks not current; then insert new ones. Best-effort two-step (transaction/RPC can be added later).
    const clear = await db.data
      .from("study_tasks")
      .update({ is_current: false })
      .eq("session_id", sessionId)
      .eq("exam_plan_id", examPlanId)
      .eq("is_current", true);
    const clearRes = fromSupabase(clear);
    if (!clearRes.ok) return clearRes;
    if (!Array.isArray(tasks) || tasks.length === 0) return { ok: true, data: [] };
    const rows = tasks.map((t) => ({
      schedule_version_id: t.schedule_version_id ?? t.scheduleVersionId ?? scheduleVersionId,
      exam_plan_id: examPlanId,
      session_id: sessionId,
      exam_plan_subject_id: t.exam_plan_subject_id ?? t.examPlanSubjectId ?? null,
      exam_plan_topic_id: t.exam_plan_topic_id ?? t.examPlanTopicId ?? null,
      task_type: t.task_type ?? t.taskType ?? "study",
      scheduled_date: t.scheduled_date ?? t.scheduledDate,
      planned_minutes: t.planned_minutes ?? t.plannedMinutes,
      priority_snapshot: t.priority_snapshot ?? t.prioritySnapshot ?? null,
      is_current: true,
    }));
    const result = await db.data.from("study_tasks").insert(rows).select("*");
    return fromSupabase(result);
  },

  async listCurrentTasks(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("study_tasks")
      .select("*")
      .eq("session_id", sessionId)
      .eq("exam_plan_id", examPlanId)
      .eq("is_current", true)
      .order("scheduled_date", { ascending: true });
    return fromSupabase(result);
  },

  async getLatestScheduleVersion(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("schedule_versions")
      .select("*")
      .eq("exam_plan_id", examPlanId)
      .order("version_no", { ascending: false })
      .limit(1)
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },
});

export function getSchedulingRepositoryStatus() {
  return { owner: ENGINE_NAMES.SCHEDULING, sessionScoped: true, deterministic: true, implemented: true, dbReady: true };
}

