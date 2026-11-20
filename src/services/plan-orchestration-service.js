import { fail, ok } from "../lib/contracts/result.js";
import { schedulingEngineContract } from "../engines/scheduling/contract.js";
import { progressEngineContract } from "../engines/progress/contract.js";
import { schedulingRepository } from "../lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../lib/db/repositories/progress-repository.js";
import { catalogRepository } from "../lib/db/repositories/catalog-repository.js";
import { analysisRepository } from "../lib/db/repositories/analysis-repository.js";
import { isNonEmptyString } from "../validation/common.js";

async function getPlanBundle(sessionId, examPlanId) {
  const planRes = await schedulingRepository.getExamPlan(sessionId, examPlanId);
  if (!planRes.ok) return planRes;
  if (!planRes.data) return fail("NOT_FOUND", "Exam plan not found.");
  const plan = planRes.data;
  const subjects = Array.isArray(plan.exam_plan_subjects) ? plan.exam_plan_subjects : [];
  const topics = Array.isArray(plan.exam_plan_topics) ? plan.exam_plan_topics : [];

  // Canonical topics for plan subjects/syllabus versions (best-effort; required for accurate C/readiness)
  const canonicalByKey = new Map();
  for (const s of subjects) {
    const subjectId = s.subject_id || s.subjectId;
    const versionId = s.syllabus_version_id || s.syllabusVersionId;
    if (!subjectId || !versionId) continue;
    const key = `${subjectId}:${versionId}`;
    if (canonicalByKey.has(key)) continue;
    const topicsRes = await catalogRepository.listCanonicalTopics(subjectId, { syllabusVersionId: versionId });
    if (topicsRes.ok && Array.isArray(topicsRes.data)) canonicalByKey.set(key, topicsRes.data);
  }
  let canonicalTopics = [];
  for (const arr of canonicalByKey.values()) canonicalTopics = canonicalTopics.concat(arr);

  // Topic signals/insights (optional)
  const topicSignals = {};
  const topicInsights = {};
  for (const t of topics) {
    const tid = t.syllabus_topic_id || t.syllabusTopicId;
    if (!tid) continue;
    const sig = await analysisRepository.getTopicPyqSignal?.(tid).catch(() => null);
    if (sig?.ok && sig.data) topicSignals[tid] = sig.data;
    // insights may be list/latest; try common method names defensively
    if (typeof analysisRepository.getLatestTopicAiInsight === "function") {
      const ins = await analysisRepository.getLatestTopicAiInsight(tid).catch(() => null);
      if (ins?.ok && ins.data) topicInsights[tid] = ins.data;
    }
  }

  const tasksRes = await schedulingRepository.listCurrentTasks(sessionId, examPlanId);
  const eventsRes = await progressRepository.listTaskEvents?.(sessionId, examPlanId).catch(() => ({ ok: true, data: [] }));
  const tasks = tasksRes.ok ? (tasksRes.data || []) : [];
  const events = eventsRes?.ok ? (eventsRes.data || []) : [];

  return ok({ plan, subjects, topics, canonicalTopics, tasks, events, topicSignals, topicInsights });
}

export async function generateAndPersistSchedule(sessionId, examPlanId, options = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 }) || !isNonEmptyString(examPlanId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid session and exam plan are required.");
  }
  const bundle = await getPlanBundle(sessionId, examPlanId);
  if (!bundle.ok) return bundle;
  const { plan, subjects, topics, tasks, events, topicSignals, topicInsights } = bundle.data;

  // derive completed topic/task state from events for recalculation correctness
  const tasksWithState = progressEngineContract.deriveTaskStates
    ? progressEngineContract.deriveTaskStates(tasks, events)
    : tasks;
  const completedTasks = tasksWithState.filter((t) => t.status === "completed");

  const referenceDate = options.referenceDate || options.reference_date || new Date().toISOString().slice(0, 10);
  const trigger = options.trigger || "manual";

  const gen = await schedulingEngineContract.generateSchedule({
    plan,
    subjects,
    topics,
    topicSignals,
    topicInsights,
    referenceDate,
    trigger,
    completedTasks,
  });
  if (!gen.ok) return gen;

  // persist: create new schedule version and replace current tasks
  // determine next version number
  const latestVersion = await schedulingRepository.getLatestScheduleVersion?.(sessionId, examPlanId).catch(() => null);
  const nextNo = latestVersion?.ok && latestVersion.data?.version_no ? Number(latestVersion.data.version_no) + 1 : 1;
  const sv = await schedulingRepository.createScheduleVersion(sessionId, examPlanId, {
    version_no: nextNo,
    trigger,
    reference_date: gen.data.scheduleVersion.reference_date,
    inputs_snapshot: gen.data.scheduleVersion.inputs_snapshot,
    overflow_summary: gen.data.scheduleVersion.overflow_summary,
  });
  if (!sv.ok) return sv;

  const persistedTasks = await schedulingRepository.replaceCurrentTasks(
    sessionId,
    examPlanId,
    gen.data.tasks || [],
    { scheduleVersionId: sv.data.id }
  );
  if (!persistedTasks.ok) return persistedTasks;

  return ok({
    scheduleVersion: sv.data,
    tasks: persistedTasks.data || [],
    overflow: gen.data.overflow,
    summary: gen.data.summary,
  });
}

export async function computeAndPersistReadiness(sessionId, examPlanId, options = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 }) || !isNonEmptyString(examPlanId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid session and exam plan are required.");
  }
  const bundle = await getPlanBundle(sessionId, examPlanId);
  if (!bundle.ok) return bundle;
  const { plan, subjects, topics, canonicalTopics, tasks, events, topicSignals, topicInsights } = bundle.data;

  const referenceDate = options.referenceDate || options.reference_date || new Date().toISOString().slice(0, 10);
  const computed = await progressEngineContract.computeReadiness({
    plan,
    subjects,
    planTopics: topics,
    canonicalTopics,
    tasks,
    taskEvents: events,
    topicSignals,
    topicInsights,
    referenceDate,
  });
  if (!computed.ok) return computed;

  // persist snapshot if available or even if not? schema allows score null
  const snapshot = await progressRepository.saveReadinessSnapshot?.(sessionId, examPlanId, {
    score: computed.data.score,
    components: { ...computed.data.components, weights: computed.data.weights, available: computed.data.available },
    selected_coverage: computed.data.components?.C_selected ?? null,
    syllabus_coverage: computed.data.components?.C ?? null,
    syllabus_version_refs: computed.data.syllabusVersionRefs ?? null,
    reference_date: referenceDate,
  }).catch(() => null);

  return ok({
    readiness: computed.data,
    snapshot: snapshot?.ok ? snapshot.data : null,
    snapshotError: snapshot && !snapshot.ok ? snapshot.error : null,
  });
}
