// Progress Engine repository (deterministic events/snapshots; session-scoped).
import { ENGINE_NAMES } from "../../config/constants.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { assertPlanScope } from "../scoping.js";

export const progressRepository = Object.freeze({
  owner: ENGINE_NAMES.PROGRESS,
  sessionScoped: true,

  async appendTaskEvent(sessionId, examPlanId, event = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      study_task_id: event.study_task_id ?? event.studyTaskId,
      exam_plan_id: examPlanId,
      session_id: sessionId,
      event_type: event.event_type ?? event.eventType,
      effective_at: event.effective_at ?? event.effectiveAt ?? new Date().toISOString(),
      metadata: event.metadata ?? null,
    };
    const result = await db.data.from("study_task_events").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async listTaskEvents(sessionId, examPlanId, options = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let query = db.data
      .from("study_task_events")
      .select("*")
      .eq("session_id", sessionId)
      .eq("exam_plan_id", examPlanId)
      .order("effective_at", { ascending: true });
    if (options.taskId) query = query.eq("study_task_id", options.taskId);
    const result = await query;
    return fromSupabase(result);
  },

  async getLatestReadinessSnapshot(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("readiness_snapshots")
      .select("*")
      .eq("session_id", sessionId)
      .eq("exam_plan_id", examPlanId)
      .order("computed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async saveReadinessSnapshot(sessionId, examPlanId, snapshot = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      exam_plan_id: examPlanId,
      session_id: sessionId,
      score: snapshot.score ?? null,
      components: snapshot.components ?? null,
      selected_coverage: snapshot.selected_coverage ?? snapshot.selectedCoverage ?? null,
      syllabus_coverage: snapshot.syllabus_coverage ?? snapshot.syllabusCoverage ?? null,
      syllabus_version_refs: snapshot.syllabus_version_refs ?? snapshot.syllabusVersionRefs ?? null,
      reference_date: snapshot.reference_date ?? snapshot.referenceDate,
    };
    const result = await db.data.from("readiness_snapshots").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },
});

export function getProgressRepositoryStatus() {
  return { owner: ENGINE_NAMES.PROGRESS, sessionScoped: true, deterministic: true, implemented: true, dbReady: true };
}

