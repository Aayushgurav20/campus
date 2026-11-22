import { fail, ok } from "../lib/contracts/result.js";
import { schedulingEngineContract } from "../engines/scheduling/contract.js";
import { progressEngineContract } from "../engines/progress/contract.js";
import { schedulingRepository } from "../lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../lib/db/repositories/progress-repository.js";
import { catalogRepository } from "../lib/db/repositories/catalog-repository.js";
import { analysisRepository } from "../lib/db/repositories/analysis-repository.js";
import { isNonEmptyString } from "../validation/common.js";

function toDateStr(d) {
  if (!d) return null;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

function deriveTopicProgressMap(tasksWithState = []) {
  const byTopic = new Map();
  for (const t of tasksWithState || []) {
    const topicId = t.exam_plan_topic_id || t.examPlanTopicId;
    if (!topicId) continue;
    if (!byTopic.has(topicId)) {
      byTopic.set(topicId, {
        topicId,
        totalTasks: 0,
        completedCount: 0,
        missedCount: 0,
        inProgressCount: 0,
        pendingCount: 0,
        hasCompletedLearnOrPractice: false,
        hasCompletedRevise: false,
        hasMissed: false,
      });
    }
    const agg = byTopic.get(topicId);
    agg.totalTasks += 1;
    const status = String(t.status || "").toLowerCase();
    const type = String(t.task_type || t.taskType || "").toLowerCase();
    if (status === "completed") {
      agg.completedCount += 1;
      if (type === "revise" || type === "revision") agg.hasCompletedRevise = true;
      else agg.hasCompletedLearnOrPractice = true;
    } else if (status === "missed") {
      agg.missedCount += 1;
      agg.hasMissed = true;
    } else {
      agg.pendingCount += 1;
    }
  }

  for (const [topicId, agg] of byTopic.entries()) {
    let topicStatus = "not_started";
    if (agg.totalTasks > 0 && agg.completedCount === agg.totalTasks) topicStatus = "completed";
    else if (agg.hasMissed) topicStatus = "needs_revision";
    else if (agg.completedCount > 0 || agg.inProgressCount > 0) topicStatus = "in_progress";
    else topicStatus = "not_started";
    agg.topicStatus = topicStatus;
    byTopic.set(topicId, agg);
  }
  return byTopic;
}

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
    const topicsRes = await catalogRepository.listCanonicalTopics(subjectId, versionId);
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
    if (typeof analysisRepository.getTopicPyqSignal === "function") {
      const sig = await analysisRepository.getTopicPyqSignal(tid).catch(() => null);
      if (sig?.ok && sig.data) topicSignals[tid] = sig.data;
    }
    if (typeof analysisRepository.getLatestTopicAiInsight === "function") {
      const ins = await analysisRepository.getLatestTopicAiInsight(tid).catch(() => null);
      if (ins?.ok && ins.data) topicInsights[tid] = ins.data;
    }
  }

  const tasksRes = await schedulingRepository.listCurrentTasks(sessionId, examPlanId);
  const eventsRes = await progressRepository.listTaskEvents?.(sessionId, examPlanId).catch(() => ({ ok: true, data: [] }));
  const tasks = tasksRes.ok ? (tasksRes.data || []) : [];
  const events = eventsRes?.ok ? (eventsRes.data || []) : [];

  const tasksWithState = progressEngineContract.deriveTaskStates
    ? progressEngineContract.deriveTaskStates(tasks, events)
    : tasks;

  return ok({ plan, subjects, topics, canonicalTopics, tasks, events, tasksWithState, topicSignals, topicInsights });
}

function enrichTopicsForScheduling({ plan, subjects, topics, tasksWithState, topicSignals, topicInsights }) {
  const subjectByPlanSubjectId = new Map();
  for (const s of subjects || []) subjectByPlanSubjectId.set(String(s.id), s);
  const topicProgress = deriveTopicProgressMap(tasksWithState || []);

  return (topics || []).map((t) => {
    const planSubject = subjectByPlanSubjectId.get(String(t.exam_plan_subject_id || t.examPlanSubjectId)) || null;
    const subjectId = t.subject_id || t.subjectId || planSubject?.subject_id || planSubject?.subjectId || null;
    const examDate = toDateStr(t.exam_date || t.examDate || planSubject?.exam_date || planSubject?.examDate);
    const syllabusTopicId = t.syllabus_topic_id || t.syllabusTopicId || null;
    const signal = syllabusTopicId ? (topicSignals?.[syllabusTopicId] || null) : null;
    const aiInsight = syllabusTopicId ? (topicInsights?.[syllabusTopicId] || null) : null;
    const progress = topicProgress.get(t.id) || { topicStatus: "not_started", totalTasks: 0, completedCount: 0, missedCount: 0, inProgressCount: 0, pendingCount: 0 };
    return {
      ...t,
      id: t.id,
      subject_id: subjectId,
      examDate,
      topicName:
        t.custom_title ||
        t.topicName ||
        t.syllabus_topics?.name ||
        t.syllabus_topics?.[0]?.name ||
        "Topic",
      estimatedMinutes: t.estimated_minutes ?? t.estimatedMinutes ?? 60,
      difficulty: t.difficulty ?? 3,
      revisionRequired: !!(t.revision_required ?? t.revisionRequired),
      studentWeakness: t.student_weakness ?? t.studentWeakness ?? null,
      dependencyTopicIds: Array.isArray(t.dependency_topic_ids) ? t.dependency_topic_ids : Array.isArray(t.dependencyTopicIds) ? t.dependencyTopicIds : [],
      signal,
      aiInsight,
      topicStatus: progress.topicStatus,
      progress,
      examPlanSubjectId: t.exam_plan_subject_id || t.examPlanSubjectId || planSubject?.id || null,
    };
  });
}

function computeDashboardSummary({ plan, subjects, tasks, readiness, referenceDate }) {
  const today = toDateStr(referenceDate) || toDateStr(new Date());
  const subjectDates = (subjects || []).map((s) => toDateStr(s.exam_date || s.examDate)).filter(Boolean).sort();
  const nextExam = subjectDates.find((d) => d >= today) || subjectDates[0] || null;
  let daysRemaining = null;
  if (nextExam) {
    const a = new Date(`${nextExam}T00:00:00Z`).getTime();
    const b = new Date(`${today}T00:00:00Z`).getTime();
    daysRemaining = Math.max(0, Math.floor((a - b) / 86400000));
  }
  const allTasks = Array.isArray(tasks) ? tasks : [];
  const todaysTasks = allTasks.filter((t) => toDateStr(t.scheduled_date || t.scheduledDate) === today);
  const completedTasks = allTasks.filter((t) => String(t.status || "").toLowerCase() === "completed").length;
  const missedTasks = allTasks.filter((t) => String(t.status || "").toLowerCase() === "missed").length;
  const pendingTasks = allTasks.filter((t) => {
    const s = String(t.status || "").toLowerCase();
    return s !== "completed" && s !== "missed";
  }).length;
  const todaysPlannedMinutes = todaysTasks.reduce((sum, t) => sum + (Number(t.planned_minutes ?? t.plannedMinutes) || 0), 0);
  const totalMinutes = allTasks.reduce((sum, t) => sum + (Number(t.planned_minutes ?? t.plannedMinutes) || 0), 0);
  const completedMinutes = allTasks
    .filter((t) => String(t.status || "").toLowerCase() === "completed")
    .reduce((sum, t) => sum + (Number(t.planned_minutes ?? t.plannedMinutes) || 0), 0);
  const overallPreparationProgress = totalMinutes > 0 ? Math.round((completedMinutes / totalMinutes) * 100) : 0;

  // High-priority remaining: prefer readiness context if available, else count P1 tasks/topics pending
  let highPriorityRemaining = readiness?.context?.highPriorityTopicsPending ?? null;
  if (highPriorityRemaining == null) {
    const p1TopicIds = new Set();
    for (const t of allTasks) {
      const band = t?.priority_snapshot?.band || t?.priority_snapshot?.priorityBand;
      const status = String(t.status || "").toLowerCase();
      if (band === "P1" && status !== "completed" && t.exam_plan_topic_id) p1TopicIds.add(String(t.exam_plan_topic_id));
    }
    highPriorityRemaining = p1TopicIds.size;
  }

  return {
    referenceDate: today,
    nextExamDate: nextExam,
    daysRemaining,
    todaysTargets: todaysTasks.length,
    todaysPlannedHours: Math.round((todaysPlannedMinutes / 60) * 100) / 100,
    todaysPlannedMinutes,
    completedTasks,
    pendingTasks,
    missedTasks,
    highPriorityRemaining,
    overallPreparationProgress,
    readinessScore: readiness?.score ?? null,
  };
}

export async function generateAndPersistSchedule(sessionId, examPlanId, options = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 }) || !isNonEmptyString(examPlanId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid session and exam plan are required.");
  }
  const bundle = await getPlanBundle(sessionId, examPlanId);
  if (!bundle.ok) return bundle;
  const { plan, subjects, topics, tasks, tasksWithState, topicSignals, topicInsights } = bundle.data;

  const referenceDate = toDateStr(options.referenceDate || options.reference_date) || toDateStr(new Date());
  const trigger = options.trigger || "manual";

  const enrichedTopics = enrichTopicsForScheduling({ plan, subjects, topics, tasksWithState, topicSignals, topicInsights });

  const gen = await schedulingEngineContract.generateSchedule({
    plan,
    subjects,
    topics: enrichedTopics,
    referenceDate,
    trigger,
    existingTasks: tasksWithState,
    config: { ...(plan?.scheduler_config || {}), ...(options.config || {}) },
  });
  if (!gen.ok) return gen;

  // determine next version number
  const latestVersion = await schedulingRepository.getLatestScheduleVersion?.(sessionId, examPlanId).catch(() => null);
  const nextNo = latestVersion?.ok && latestVersion.data?.version_no ? Number(latestVersion.data.version_no) + 1 : 1;

  const inputsSnapshot = {
    referenceDate,
    trigger,
    dailyStudyHours: plan.daily_study_hours,
    startDate: plan.start_date || null,
    revisionRatio: plan.revision_ratio ?? null,
    subjectExamDates: (subjects || []).map((s) => ({ subjectId: s.subject_id, examDate: s.exam_date })),
    topicCount: enrichedTopics.length,
    priorityReliability: gen.data.priorityReliability || null,
    explanations: gen.data.explanations || [],
  };

  const sv = await schedulingRepository.createScheduleVersion(sessionId, examPlanId, {
    version_no: nextNo,
    trigger,
    reference_date: referenceDate,
    inputs_snapshot: inputsSnapshot,
    overflow_summary: gen.data.overflow || null,
  });
  if (!sv.ok) return sv;

  const preserveTaskIds = (gen.data.tasks || []).filter((t) => t?.preserved && t?.id).map((t) => t.id);
  const persistedTasksRes = await schedulingRepository.replaceCurrentTasks(
    sessionId,
    examPlanId,
    gen.data.tasks || [],
    { scheduleVersionId: sv.data.id, preserveTaskIds }
  );
  if (!persistedTasksRes.ok) return persistedTasksRes;

  const persistedTasks = persistedTasksRes.data || [];

  // Best-effort priority snapshot persistence (new table; ignore if migration not applied)
  try {
    const dbRes = await (await import("../lib/db/client.js")).getDbClient({ role: "service" });
    if (dbRes?.ok && Array.isArray(gen.data.topicPriorities) && gen.data.topicPriorities.length) {
      const rows = gen.data.topicPriorities
        .filter((tp) => tp?.examPlanTopicId && tp?.priority)
        .map((tp) => ({
          exam_plan_id: examPlanId,
          schedule_version_id: sv.data.id,
          exam_plan_topic_id: tp.examPlanTopicId,
          score_total: tp.priority.score ?? tp.priority.totalScore ?? 0,
          band: tp.priority.band ?? tp.priority.priorityBand ?? "P3",
          weights: tp.priority.weights || {},
          thresholds: tp.priority.thresholds || {},
          factors: tp.priority.components || tp.priority.factors || {},
          confidence: tp.priority.confidence ?? null,
          reliability: tp.priority.reliability ?? null,
          computed_at: new Date().toISOString(),
          reference_date: referenceDate,
        }));
      if (rows.length) await dbRes.data.from("exam_plan_topic_priority_snapshots").insert(rows);
    }
  } catch {
    // optional explainability storage
  }

  // Compute/persist readiness after schedule update
  let readiness = null;
  try {
    const readinessRes = await computeAndPersistReadiness(sessionId, examPlanId, { referenceDate });
    if (readinessRes?.ok) readiness = readinessRes.data?.readiness || null;
  } catch {
    readiness = null;
  }

  const dashboard = computeDashboardSummary({ plan, subjects, tasks: persistedTasks, readiness, referenceDate });

  return ok({
    scheduleVersion: sv.data,
    tasks: persistedTasks,
    overflow: gen.data.overflow,
    summary: {
      ...(gen.data.meta || {}),
      trigger,
      referenceDate,
      priorityReliability: gen.data.priorityReliability || null,
    },
    explanations: gen.data.explanations || [],
    topicPriorities: gen.data.topicPriorities || [],
    dashboard,
    readiness,
  });
}

export async function computeAndPersistReadiness(sessionId, examPlanId, options = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 }) || !isNonEmptyString(examPlanId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid session and exam plan are required.");
  }
  const bundle = await getPlanBundle(sessionId, examPlanId);
  if (!bundle.ok) return bundle;
  const { plan, subjects, topics, canonicalTopics, tasks, events, tasksWithState, topicSignals, topicInsights } = bundle.data;

  const referenceDate = toDateStr(options.referenceDate || options.reference_date) || toDateStr(new Date());

  // Provide enriched topics and task states to readiness for better accuracy
  const enrichedTopics = enrichTopicsForScheduling({ plan, subjects, topics, tasksWithState, topicSignals, topicInsights });

  const computed = await progressEngineContract.computeReadiness({
    plan,
    subjects,
    planTopics: enrichedTopics,
    canonicalTopics,
    tasks: tasksWithState,
    taskEvents: events,
    topicSignals,
    topicInsights,
    referenceDate,
  });
  if (!computed.ok) return computed;

  const snapshot = await progressRepository.saveReadinessSnapshot?.(sessionId, examPlanId, {
    score: computed.data.score,
    components: { ...computed.data.components, weights: computed.data.weights, available: computed.data.available },
    selected_coverage: computed.data.components?.C_selected ?? null,
    syllabus_coverage: computed.data.components?.C ?? null,
    syllabus_version_refs: computed.data.syllabusVersionRefs ?? null,
    reference_date: referenceDate,
  }).catch(() => null);

  const dashboard = computeDashboardSummary({ plan, subjects, tasks: tasksWithState, readiness: computed.data, referenceDate });

  return ok({
    readiness: computed.data,
    dashboard,
    snapshot: snapshot?.ok ? snapshot.data : null,
    snapshotError: snapshot && !snapshot.ok ? snapshot.error : null,
  });
}
