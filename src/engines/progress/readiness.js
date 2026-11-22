/**
 * Deterministic progress state derivation and readiness computation (SB-47..SB-52, FR-RI).
 * Pure functions only: no AI/network/DB access, no schedule generation.
 */

import { rankPlanTopics, selectHighPriorityTopics } from "../scheduling/priority.js";

const DEFAULT_WEIGHTS = Object.freeze({ H: 0.4, C: 0.3, R: 0.15, T: 0.15 });

function round2(value) {
  return Math.round(value * 100) / 100;
}

function clampScore(value) {
  return Math.max(0, Math.min(100, value));
}

function toDateStr(d) {
  if (!d) return null;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

function daysUntil(examDateStr, referenceDateStr) {
  const exam = toDateStr(examDateStr);
  const ref = toDateStr(referenceDateStr);
  if (!exam || !ref) return null;
  const e = new Date(`${exam}T00:00:00Z`);
  const r = new Date(`${ref}T00:00:00Z`);
  return Math.floor((e.getTime() - r.getTime()) / 86400000);
}

function weightOf(item, { preferMinutes = true } = {}) {
  const m = item?.estimatedMinutes ?? item?.estimated_minutes ?? item?.plannedMinutes ?? item?.planned_minutes;
  if (preferMinutes && Number.isFinite(Number(m)) && Number(m) > 0) return Number(m);
  return 1; // equal weight fallback
}

function weightedRatio(items = [], isCompletedFn) {
  let total = 0;
  let done = 0;
  for (const item of items) {
    const w = weightOf(item);
    total += w;
    if (isCompletedFn(item)) done += w;
  }
  if (total <= 0) return { ratio: null, completedWeight: 0, totalWeight: 0 };
  return { ratio: done / total, completedWeight: done, totalWeight: total };
}

export function deriveTaskStates(tasks = [], events = []) {
  const byTask = new Map();
  for (const ev of events || []) {
    const taskId = ev.study_task_id || ev.studyTaskId || ev.task_id || ev.taskId;
    if (!taskId) continue;
    const at = ev.effective_at || ev.effectiveAt || ev.created_at || ev.createdAt || "";
    const prev = byTask.get(taskId);
    if (!prev || String(at) >= String(prev.at)) {
      byTask.set(taskId, { event: ev, at: String(at), type: ev.event_type || ev.eventType });
    }
  }
  return (tasks || []).map((task) => {
    const id = task.id || task.task_id || task.study_task_id;
    const latest = byTask.get(id);
    const type = latest?.type;
    const status = type === "completed" ? "completed" : type === "missed" ? "missed" : "pending";
    return { ...task, status, latestEvent: latest?.event || null };
  });
}

function normalizePlanTopics({ planTopics = [], subjects = [], topicSignals = {}, topicInsights = {}, referenceDate }) {
  const subjectById = new Map();
  for (const s of subjects || []) {
    const key = s.id || s.exam_plan_subject_id || s.examPlanSubjectId;
    if (key) subjectById.set(key, s);
  }
  return (planTopics || []).map((t) => {
    const subjKey = t.exam_plan_subject_id || t.examPlanSubjectId;
    const subj = subjectById.get(subjKey) || {};
    const topicId = t.syllabus_topic_id || t.syllabusTopicId || null;
    const signal = topicId ? (topicSignals[topicId] || topicSignals[String(topicId)] || {}) : {};
    const insight = topicId ? (topicInsights[topicId] || topicInsights[String(topicId)] || {}) : {};
    return {
      ...t,
      examDate: subj.exam_date || subj.examDate || t.exam_date || t.examDate || null,
      subjectId: subj.subject_id || subj.subjectId || t.subject_id || t.subjectId || null,
      syllabusVersionId: subj.syllabus_version_id || subj.syllabusVersionId || t.syllabus_version_id || t.syllabusVersionId || null,
      verifiedFrequency: signal.frequency_count ?? signal.verified_frequency ?? 0,
      aiImportance: insight.importance_recommendation ?? 0,
      topicName: t.custom_title || t.name || t.topicName || "Topic",
    };
  });
}

function uniqueBy(items = [], keyFn) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const k = keyFn(item);
    if (k == null) { out.push(item); continue; }
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

export function computeReadiness(input = {}) {
  const {
    plan = {},
    subjects = [],
    planTopics = [],
    canonicalTopics = [], // full canonical topics for plan subjects/syllabus versions (for C denominator)
    tasks = [],
    taskEvents = [],
    topicSignals = {},
    topicInsights = {},
    referenceDate = toDateStr(new Date()),
  } = input;

  const normalizedTopics = normalizePlanTopics({ planTopics, subjects, topicSignals, topicInsights, referenceDate });
  const rankedTopics = rankPlanTopics(normalizedTopics, { referenceDate });

  // Completion state: derive from tasks/events if provided; fallback to topic flags.
  const tasksWithState = deriveTaskStates(tasks, taskEvents);
  const completedTaskTopicIds = new Set();
  const completedRevisionTopicIds = new Set();
  for (const task of tasksWithState) {
    if (task.status !== "completed") continue;
    const tid = task.exam_plan_topic_id || task.examPlanTopicId || task.topic_id || task.topicId;
    const type = String(task.task_type || task.taskType || "study").toLowerCase();
    if (!tid) continue;
    if (type === "revision" || type === "revise") completedRevisionTopicIds.add(tid);
    else completedTaskTopicIds.add(tid); // study/learn/practice count toward coverage progress
  }

  const isStudyCompleted = (topic) => {
    const id = topic.id || topic.exam_plan_topic_id || topic.examPlanTopicId;
    if (topic.studyCompleted != null) return Boolean(topic.studyCompleted);
    if (completedTaskTopicIds.has(id)) return true;
    // fallback: explicit status
    return topic.status === "completed" || topic.topicStatus === "completed";
  };
  const isRevisionCompleted = (topic) => {
    const id = topic.id || topic.exam_plan_topic_id || topic.examPlanTopicId;
    if (topic.revisionCompleted != null) return Boolean(topic.revisionCompleted);
    if (completedRevisionTopicIds.has(id)) return true;
    return false;
  };

  // SB-99 / no topics: not available
  const canonicalList = Array.isArray(canonicalTopics) ? canonicalTopics : [];
  const hasCanonicalTopics = canonicalList.length > 0;
  const selectedCanonicalTopics = normalizedTopics.filter((t) => t.is_canonical !== false && (t.syllabus_topic_id || t.syllabusTopicId));
  const hasSelectedTopics = normalizedTopics.length > 0;

  if (!hasCanonicalTopics && !hasSelectedTopics) {
    return {
      ok: true,
      data: {
        available: false,
        score: null,
        reason: "NO_TOPICS",
        message: "Readiness is not available because no topics exist for this plan.",
        referenceDate,
        disclaimer: "Exam readiness is an internal preparation indicator, not a prediction or guarantee of examination marks.",
      },
    };
  }

  // H: top 33% of selected plan topics by deterministic priority
  const highPriority = selectHighPriorityTopics(rankedTopics);
  const hStats = weightedRatio(highPriority, (t) => isStudyCompleted(t));
  const H = hStats.ratio;

  // C: full canonical topic set for plan subjects/syllabus version
  const canonicalIds = new Set(canonicalList.map((c) => c.id || c.syllabus_topic_id || c.syllabusTopicId));
  // Build completion map for canonical topics from selected plan topics/tasks
  const selectedByCanonicalId = new Map();
  for (const t of selectedCanonicalTopics) {
    const cid = t.syllabus_topic_id || t.syllabusTopicId;
    if (cid) selectedByCanonicalId.set(cid, t);
  }
  const canonicalCompletionItems = canonicalList.map((c) => {
    const cid = c.id || c.syllabus_topic_id || c.syllabusTopicId;
    const selected = selectedByCanonicalId.get(cid);
    return {
      ...c,
      _completed: selected ? isStudyCompleted(selected) : false,
    };
  });
  const cStats = weightedRatio(canonicalCompletionItems, (t) => t._completed);
  const C = hasCanonicalTopics ? cStats.ratio : null;

  // C_selected for display
  const uniqueSelectedCanonical = uniqueBy(selectedCanonicalTopics, (t) => t.syllabus_topic_id || t.syllabusTopicId);
  const cSelectedStats = weightedRatio(uniqueSelectedCanonical, (t) => isStudyCompleted(t));
  const C_selected = uniqueSelectedCanonical.length > 0 ? cSelectedStats.ratio : null;

  // R: completed required revision weight / total required revision weight
  const revisionTopics = normalizedTopics.filter((t) => t.revision_required || t.revisionRequired);
  const rStats = weightedRatio(revisionTopics, (t) => isRevisionCompleted(t));
  const R = revisionTopics.length > 0 ? rStats.ratio : null;

  // T: time feasibility
  const dailyHours = Number(plan.daily_study_hours ?? plan.dailyStudyHours ?? 0);
  // remaining available study hours = sum of daily_study_hours across remaining days before relevant exam dates
  // remaining effort hours = estimated pending study/revision time for all incomplete canonical topics in plan's subjects, plus required revision
  let minDaysRemaining = null;
  let totalAvailableHours = 0;
  const ref = toDateStr(referenceDate);
  const relevantExamDates = (subjects || []).map((s) => s.exam_date || s.examDate).filter(Boolean);
  for (const ed of relevantExamDates) {
    const d = daysUntil(ed, ref);
    if (d == null) continue;
    const remainingDays = Math.max(0, d); // days before exam date
    if (minDaysRemaining == null || remainingDays < minDaysRemaining) minDaysRemaining = remainingDays;
    totalAvailableHours += Math.max(0, dailyHours) * remainingDays;
  }
  // If no exam dates, cannot compute T meaningfully
  let T = null;
  let remainingEffortHours = null;
  if (relevantExamDates.length > 0 && dailyHours > 0) {
    // pending effort across all incomplete canonical topics in plan subjects + required revision
    let remainingMinutes = 0;
    // use canonical topics as basis (SB-50 says "all incomplete canonical topics in the plan's subjects")
    const planSubjectIds = new Set((subjects || []).map((s) => s.subject_id || s.subjectId).filter(Boolean));
    const planVersionIds = new Set((subjects || []).map((s) => s.syllabus_version_id || s.syllabusVersionId).filter(Boolean));
    const relevantCanonical = canonicalList.filter((c) => {
      const sid = c.subject_id || c.subjectId;
      const vid = c.syllabus_version_id || c.syllabusVersionId;
      const subjectOk = planSubjectIds.size === 0 || planSubjectIds.has(sid);
      const versionOk = planVersionIds.size === 0 || !vid || planVersionIds.has(vid);
      return subjectOk && versionOk;
    });
    for (const c of relevantCanonical) {
      const cid = c.id || c.syllabus_topic_id || c.syllabusTopicId;
      const selected = selectedByCanonicalId.get(cid);
      const est = (selected?.estimatedMinutes ?? selected?.estimated_minutes ?? c.estimatedMinutes ?? c.estimated_minutes ?? 60);
      const done = selected ? isStudyCompleted(selected) : false;
      if (!done) remainingMinutes += Number(est) || 0;
      // required revision effort (if selected/topic requires revision and not done)
      const revReq = selected ? Boolean(selected.revision_required || selected.revisionRequired) : false;
      const revDone = selected ? isRevisionCompleted(selected) : false;
      if (revReq && !revDone) {
        // revision effort: default fraction or min block; use 30m default
        remainingMinutes += Math.max(30, Math.round((Number(est) || 60) * 0.3));
      }
    }
    // also include non-canonical/custom selected topics pending effort
    for (const t of normalizedTopics) {
      if (t.is_canonical !== false && (t.syllabus_topic_id || t.syllabusTopicId)) continue;
      const est = t.estimatedMinutes ?? t.estimated_minutes ?? 30;
      if (!isStudyCompleted(t)) remainingMinutes += Number(est) || 0;
      if ((t.revision_required || t.revisionRequired) && !isRevisionCompleted(t)) {
        remainingMinutes += Math.max(30, Math.round((Number(est) || 30) * 0.3));
      }
    }

    remainingEffortHours = remainingMinutes / 60;
    if (remainingEffortHours <= 0) T = 1;
    else T = Math.min(1, totalAvailableHours / remainingEffortHours);
  }

  // redistribute weights across available components
  const availability = { H: H != null, C: C != null, R: R != null, T: T != null };
  const availableKeys = Object.keys(DEFAULT_WEIGHTS).filter((k) => availability[k]);
  let weights = { H: 0, C: 0, R: 0, T: 0 };
  let redistributed = false;
  if (availableKeys.length === 0) {
    // no computable components but topics exist (edge) -> not available
    return {
      ok: true,
      data: {
        available: false,
        score: null,
        reason: "INSUFFICIENT_DATA",
        message: "Readiness components are unavailable with current data.",
        referenceDate,
        components: { H, C, R, T, C_selected },
        disclaimer: "Exam readiness is an internal preparation indicator, not a prediction or guarantee of examination marks.",
      },
    };
  } else if (availableKeys.length === 4) {
    weights = { ...DEFAULT_WEIGHTS };
  } else {
    redistributed = true;
    const total = availableKeys.reduce((sum, k) => sum + DEFAULT_WEIGHTS[k], 0);
    for (const k of availableKeys) weights[k] = DEFAULT_WEIGHTS[k] / total;
  }

  const scoreFloat =
    (weights.H * (H ?? 0)) +
    (weights.C * (C ?? 0)) +
    (weights.R * (R ?? 0)) +
    (weights.T * (T ?? 0));
  const score = clampScore(Math.round(100 * scoreFloat));

  const highPriorityCompleted = highPriority.filter(isStudyCompleted).length;
  const highPriorityPending = highPriority.length - highPriorityCompleted;

  return {
    ok: true,
    data: {
      available: true,
      score,
      scoreFloat: round2(100 * scoreFloat),
      referenceDate,
      weights: { ...weights },
      defaultWeights: { ...DEFAULT_WEIGHTS },
      redistributed,
      components: {
        H: H == null ? null : round2(H),
        C: C == null ? null : round2(C),
        R: R == null ? null : round2(R),
        T: T == null ? null : round2(T),
        C_selected: C_selected == null ? null : round2(C_selected),
      },
      raw: {
        highPriority: hStats,
        syllabusCoverage: cStats,
        selectedCoverage: cSelectedStats,
        revision: rStats,
        timeFeasibility: { ratio: T, totalAvailableHours: round2(totalAvailableHours || 0), remainingEffortHours: remainingEffortHours == null ? null : round2(remainingEffortHours) },
      },
      context: {
        daysRemaining: minDaysRemaining,
        highPriorityTopicsCompleted: highPriorityCompleted,
        highPriorityTopicsPending: highPriorityPending,
        highPriorityTopicCount: highPriority.length,
        selectedTopicCount: normalizedTopics.length,
        canonicalTopicCount: canonicalList.length,
      },
      syllabusVersionRefs: plan.syllabus_version_refs || plan.syllabusVersionRefs || null,
      disclaimer: "Exam readiness is an internal preparation indicator, not a prediction or guarantee of examination marks.",
    },
  };
}
