/**
 * Deterministic schedule generation/recalculation (Scheduling Engine, pure).
 * - No AI/network/DB access, no progress/readiness writes.
 * - Produces Learn/Practice/Revise tasks with priorities, respecting constraints.
 */

import { ok, fail } from "../../lib/contracts/result.js";
import { rankPlanTopics, summarizePriorityReliability } from "./priority.js";

const DEFAULT_CONFIG = Object.freeze({
  minBlockMinutes: 30,
  maxBlockMinutes: 120,
  defaultTopicMinutes: 60,
  revisionRatio: 0.2, // share of topic effort or capacity reserved for revision/practice mix
  revisionReserveDaysRatio: 0.15, // portion of horizon reserved near exam for revision emphasis
  minRevisionReserveDays: 1,
  maxHardDifficultyBlocksPerDay: 2,
  hardDifficultyThreshold: 4,
  learnShare: 0.5,
  practiceShare: 0.3,
  reviseShare: 0.2,
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function toNum(value, fallback = null) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function roundInt(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}
function toDateStr(d) {
  if (!d) return null;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}
function addDays(dateStr, days) {
  const d = new Date(`${toDateStr(dateStr)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}
function daysBetweenInclusive(startStr, endStr) {
  const s = new Date(`${toDateStr(startStr)}T00:00:00Z`);
  const e = new Date(`${toDateStr(endStr)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return [];
  if (e < s) return [];
  const out = [];
  const cur = new Date(s);
  while (cur <= e) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
function diffDays(a, b) {
  const da = new Date(`${toDateStr(a)}T00:00:00Z`);
  const db = new Date(`${toDateStr(b)}T00:00:00Z`);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  return Math.floor((da.getTime() - db.getTime()) / 86400000);
}
function minutesPerDay(plan, config) {
  const hours = toNum(plan?.daily_study_hours ?? plan?.dailyStudyHours, null);
  if (hours == null) return 120;
  return clamp(Math.round(hours * 60), config.minBlockMinutes, 24 * 60);
}
function normalizeConfig(plan = {}, config = {}) {
  const c = { ...DEFAULT_CONFIG, ...(plan?.scheduler_config || {}), ...(config || {}) };
  c.minBlockMinutes = clamp(toNum(c.minBlockMinutes, 30), 15, 240);
  c.maxBlockMinutes = clamp(toNum(c.maxBlockMinutes, 120), c.minBlockMinutes, 480);
  c.defaultTopicMinutes = clamp(toNum(c.defaultTopicMinutes, 60), 15, 600);
  c.revisionRatio = clamp(toNum(c.revisionRatio, plan?.revision_ratio ?? plan?.revisionRatio ?? 0.2), 0, 0.8);
  c.revisionReserveDaysRatio = clamp(toNum(c.revisionReserveDaysRatio, 0.15), 0, 0.5);
  c.minRevisionReserveDays = clamp(toNum(c.minRevisionReserveDays, 1), 0, 30);
  c.maxHardDifficultyBlocksPerDay = clamp(toNum(c.maxHardDifficultyBlocksPerDay, 2), 0, 20);
  c.hardDifficultyThreshold = clamp(toNum(c.hardDifficultyThreshold, 4), 1, 5);
  const ls = clamp(toNum(c.learnShare, 0.5), 0, 1);
  const ps = clamp(toNum(c.practiceShare, 0.3), 0, 1);
  const rs = clamp(toNum(c.reviseShare, 0.2), 0, 1);
  const sum = ls + ps + rs || 1;
  c.learnShare = ls / sum; c.practiceShare = ps / sum; c.reviseShare = rs / sum;
  return c;
}

function subjectExamDate(subjects = [], subjectId = null, fallback = null) {
  if (!subjectId) return fallback;
  const found = (Array.isArray(subjects) ? subjects : []).find((s) => String(s.subject_id ?? s.subjectId) === String(subjectId));
  return toDateStr(found?.exam_date ?? found?.examDate) || fallback;
}
function earliestExamDate(subjects = [], fallback = null) {
  const dates = (Array.isArray(subjects) ? subjects : [])
    .map((s) => toDateStr(s.exam_date ?? s.examDate))
    .filter(Boolean)
    .sort();
  return dates[0] || fallback;
}

function normalizeTopicStatus(topic = {}) {
  const s = String(topic.topicStatus || topic.topic_status || topic.progress?.topicStatus || topic.progress?.status || "not_started").toLowerCase();
  if (["completed", "needs_revision", "in_progress", "not_started"].includes(s)) return s;
  return "not_started";
}

function topoSortTopicIds(topics = []) {
  const byId = new Map();
  for (const t of topics) if (t?.id) byId.set(String(t.id), t);
  const ids = [...byId.keys()];
  const deps = new Map();
  for (const id of ids) {
    const t = byId.get(id);
    const raw = Array.isArray(t?.dependencyTopicIds) ? t.dependencyTopicIds : Array.isArray(t?.dependency_topic_ids) ? t.dependency_topic_ids : [];
    const filtered = raw.map(String).filter((d) => d && d !== id && byId.has(d));
    deps.set(id, filtered);
  }
  const indeg = new Map(ids.map((id) => [id, 0]));
  for (const [id, ds] of deps.entries()) {
    for (const d of ds) indeg.set(id, (indeg.get(id) || 0) + 1);
  }
  const rankIndex = new Map(ids.map((id, i) => [id, i]));
  const ready = ids.filter((id) => (indeg.get(id) || 0) === 0).sort((a, b) => (rankIndex.get(a) - rankIndex.get(b)));
  const out = [];
  while (ready.length) {
    const id = ready.shift();
    out.push(id);
    for (const [nid, ds] of deps.entries()) {
      if (!ds.includes(id)) continue;
      indeg.set(nid, (indeg.get(nid) || 0) - 1);
      if (indeg.get(nid) === 0 && !out.includes(nid) && !ready.includes(nid)) {
        ready.push(nid);
        ready.sort((a, b) => (rankIndex.get(a) - rankIndex.get(b)));
      }
    }
  }
  // cycle or leftovers: append remaining in original rank order
  for (const id of ids) if (!out.includes(id)) out.push(id);
  return out;
}

function buildWorkItems(rankedTopics = [], config = {}) {
  const items = [];
  for (const t of rankedTopics) {
    const topicId = t.id || t.exam_plan_topic_id;
    if (!topicId) continue;
    const status = normalizeTopicStatus(t);
    const total = Math.max(config.minBlockMinutes, roundInt(t.estimatedMinutes ?? t.estimated_minutes ?? config.defaultTopicMinutes));
    const revisionRequired = !!(t.revisionRequired ?? t.revision_required);
    let learnM = 0, practiceM = 0, reviseM = 0;

    if (status === "completed") {
      learnM = 0; practiceM = 0;
      reviseM = revisionRequired ? Math.max(config.minBlockMinutes, roundInt(total * config.reviseShare)) : 0;
    } else if (status === "needs_revision") {
      learnM = 0;
      practiceM = Math.max(config.minBlockMinutes, roundInt(total * config.practiceShare));
      reviseM = Math.max(config.minBlockMinutes, roundInt(total * config.reviseShare) + (revisionRequired ? config.minBlockMinutes : 0));
    } else if (status === "in_progress") {
      // remaining work biased toward practice/revise but keep simple
      learnM = Math.max(config.minBlockMinutes, roundInt(total * config.learnShare * 0.5));
      practiceM = Math.max(config.minBlockMinutes, roundInt(total * config.practiceShare));
      reviseM = Math.max(revisionRequired ? config.minBlockMinutes : 0, roundInt(total * config.reviseShare));
    } else {
      learnM = Math.max(config.minBlockMinutes, roundInt(total * config.learnShare));
      practiceM = Math.max(config.minBlockMinutes, roundInt(total * config.practiceShare));
      reviseM = Math.max(revisionRequired ? config.minBlockMinutes : 0, roundInt(total * config.reviseShare));
    }

    // Ensure at least some work if not completed and totals zeroed oddly
    if (status !== "completed" && learnM + practiceM + reviseM === 0) {
      learnM = Math.max(config.minBlockMinutes, roundInt(total * 0.6));
      practiceM = Math.max(0, roundInt(total * 0.2));
      reviseM = revisionRequired ? Math.max(config.minBlockMinutes, roundInt(total * 0.2)) : 0;
    }

    const pushType = (type, minutes) => {
      if (minutes <= 0) return;
      // split into blocks
      let rem = minutes;
      let idx = 0;
      while (rem > 0) {
        const block = rem > config.maxBlockMinutes && rem - config.maxBlockMinutes >= config.minBlockMinutes
          ? config.maxBlockMinutes
          : Math.min(rem, config.maxBlockMinutes);
        items.push({
          workId: `${topicId}:${type}:${idx}`,
          examPlanTopicId: topicId,
          examPlanSubjectId: t.exam_plan_subject_id ?? t.examPlanSubjectId ?? null,
          subjectId: t.subject_id ?? t.subjectId ?? null,
          topicName: t.topicName || "Topic",
          taskType: type, // learn | practice | revise
          plannedMinutes: block,
          priority: t.priority || null,
          priorityScore: t.priorityScore ?? t.priority?.score ?? 0,
          priorityBand: t.priorityBand ?? t.priority?.band ?? "P3",
          difficulty: clamp(toNum(t.difficulty, 3), 1, 5),
          dependencyTopicIds: Array.isArray(t.dependencyTopicIds) ? t.dependencyTopicIds.map(String) : Array.isArray(t.dependency_topic_ids) ? t.dependency_topic_ids.map(String) : [],
          examDate: t.examDate || null,
          topicStatus: status,
          phaseIndex: type === "learn" ? 0 : type === "practice" ? 1 : 2,
          blockIndex: idx,
        });
        rem -= block;
        idx += 1;
      }
    };

    // Sensible progression: Learn -> Practice -> Revise
    pushType("learn", learnM);
    pushType("practice", practiceM);
    pushType("revise", reviseM);
  }
  return items;
}

function isTaskPreservable(task, referenceDate) {
  if (!task) return false;
  const date = toDateStr(task.scheduled_date || task.scheduledDate);
  if (!date) return false;
  if (referenceDate && date < referenceDate) return true; // past = immutable
  const status = String(task.status || task.taskStatus || "").toLowerCase();
  if (status === "completed" || status === "missed") return true;
  // explicit flag support
  if (task.preserved || task.is_preserved) return true;
  return false;
}

function buildDayPlans(days, perDayMinutes) {
  return days.map((date) => ({ date, capacity: perDayMinutes, used: 0, hardBlocks: 0, tasks: [] }));
}

function canPlaceOnDay(dayPlan, item, config, { revisionOnly = false } = {}) {
  if (!dayPlan) return false;
  if (revisionOnly && item.taskType !== "revise" && item.taskType !== "practice") return false;
  if (dayPlan.used + item.plannedMinutes > dayPlan.capacity) return false;
  const isHard = Number(item.difficulty || 3) >= config.hardDifficultyThreshold && item.taskType !== "revise";
  if (isHard && dayPlan.hardBlocks >= config.maxHardDifficultyBlocksPerDay) return false;
  return true;
}

function placeItem(dayPlans, startIdx, item, config, opts = {}) {
  for (let i = Math.max(0, startIdx); i < dayPlans.length; i += 1) {
    const dp = dayPlans[i];
    if (canPlaceOnDay(dp, item, config, opts)) {
      dp.tasks.push(item);
      dp.used += item.plannedMinutes;
      const isHard = Number(item.difficulty || 3) >= config.hardDifficultyThreshold && item.taskType !== "revise";
      if (isHard) dp.hardBlocks += 1;
      return i;
    }
  }
  return -1;
}

export function generateSchedule(input = {}) {
  const {
    plan,
    subjects = [],
    topics = [],
    referenceDate = null,
    trigger = "initial",
    existingTasks = [],
    preservedTasks = [],
    completedTopicStudyIds = [],
    config: inputConfig = {},
  } = input || {};

  if (!plan) return fail("INVALID_INPUT", "Plan is required for schedule generation.");

  const config = normalizeConfig(plan, { ...(plan?.scheduler_config || {}), ...inputConfig });
  const refDate = toDateStr(referenceDate) || toDateStr(plan?.start_date || plan?.startDate) || toDateStr(new Date().toISOString());
  const startDate = toDateStr(plan?.start_date || plan?.startDate) || refDate;
  const horizonStart = startDate < refDate ? refDate : startDate; // do not generate in past
  const exam = earliestExamDate(subjects, null);
  if (!exam) {
    return ok({
      tasks: [],
      overflow: { isOverflow: false, overflowMinutes: 0, insufficientTime: false, tradeOffs: [] },
      meta: { trigger, referenceDate: refDate, generated: 0, days: 0, reason: "NO_EXAM_DATE" },
      priorityReliability: { totalTopics: 0, insufficientDataTopics: 0, lessReliable: false, unavailableByFactor: {} },
      explanations: ["No exam date available; schedule not generated."],
    });
  }
  const lastStudyDay = addDays(exam, -1);
  if (lastStudyDay < horizonStart) {
    return ok({
      tasks: [],
      overflow: { isOverflow: true, overflowMinutes: 0, insufficientTime: true, tradeOffs: ["Exam date is before the available planning horizon."] },
      meta: { trigger, referenceDate: refDate, generated: 0, days: 0, reason: "NO_AVAILABLE_DAYS" },
      priorityReliability: summarizePriorityReliability([]),
      explanations: ["Insufficient time: exam date is not after the planning start/reference date."],
    });
  }

  const days = daysBetweenInclusive(horizonStart, lastStudyDay);
  const perDay = minutesPerDay(plan, config);
  const dayPlans = buildDayPlans(days, perDay);

  // Preserve immutable tasks (past/completed/missed) so they remain in active schedule.
  const existing = [
    ...(Array.isArray(existingTasks) ? existingTasks : []),
    ...(Array.isArray(preservedTasks) ? preservedTasks : []),
  ];
  const preserved = [];
  const seenPreserve = new Set();
  for (const t of existing) {
    const id = t?.id || t?.task_id;
    if (id && seenPreserve.has(String(id))) continue;
    if (!isTaskPreservable(t, refDate)) continue;
    const date = toDateStr(t.scheduled_date || t.scheduledDate);
    if (!date) continue;
    const dp = dayPlans.find((d) => d.date === date);
    const mins = Math.max(0, roundInt(t.planned_minutes ?? t.plannedMinutes ?? 0));
    // count capacity usage even for preserved tasks to avoid overloading day
    if (dp && mins > 0) dp.used += mins;
    const normalized = {
      id: id || undefined,
      exam_plan_subject_id: t.exam_plan_subject_id ?? t.examPlanSubjectId ?? null,
      exam_plan_topic_id: t.exam_plan_topic_id ?? t.examPlanTopicId ?? null,
      task_type: t.task_type ?? t.taskType ?? "learn",
      scheduled_date: date,
      planned_minutes: mins || config.minBlockMinutes,
      priority_snapshot: t.priority_snapshot ?? t.prioritySnapshot ?? null,
      status: t.status || t.taskStatus || "preserved",
      preserved: true,
    };
    preserved.push(normalized);
    if (id) seenPreserve.add(String(id));
  }

  // Rank topics with priority engine (deterministic)
  const completedIdsIterable =
    completedTopicStudyIds && typeof completedTopicStudyIds[Symbol.iterator] === "function" && !Array.isArray(completedTopicStudyIds)
      ? Array.from(completedTopicStudyIds)
      : Array.isArray(completedTopicStudyIds)
      ? completedTopicStudyIds
      : [];
  const completedSet = new Set(completedIdsIterable.map(String));
  const ranked = rankPlanTopics(Array.isArray(topics) ? topics : [], { referenceDate: refDate, config });

  // Exclude topics completed as new learning tasks per progress state, but allow revision/needs_revision handling in work builder.
  const eligible = ranked.map((t) => {
    const id = String(t.id || t.exam_plan_topic_id || "");
    if (completedSet.has(id)) return { ...t, topicStatus: "completed" };
    return t;
  });

  // Respect dependencies by topological ordering on ranked list.
  const order = topoSortTopicIds(eligible);
  const byId = new Map(eligible.map((t) => [String(t.id || t.exam_plan_topic_id), t]));
  const orderedTopics = order.map((id) => byId.get(id)).filter(Boolean);

  const workItems = buildWorkItems(orderedTopics, config);
  // Dependency-aware gating: if any dependency not completed, delay dependent learn/practice until after deps' learn/practice appear.
  // Simple approach: index of first unsatisfied dependency completion in this generation not known; instead ensure dependents are placed after deps by sequence using dep map.
  const depMap = new Map();
  for (const t of orderedTopics) depMap.set(String(t.id), Array.isArray(t.dependencyTopicIds) ? t.dependencyTopicIds.map(String) : Array.isArray(t.dependency_topic_ids) ? t.dependency_topic_ids.map(String) : []);

  // Schedule placement
  const totalDays = dayPlans.length;
  const reserveDays = totalDays >= 3 ? Math.max(config.minRevisionReserveDays, Math.ceil(totalDays * config.revisionReserveDaysRatio)) : (totalDays >= 2 ? 1 : 0);
  const reserveStartIdx = Math.max(0, totalDays - reserveDays);
  const topicNextAllowedDayIdx = new Map(); // topicId -> idx

  // helper: ensure deps placed before dependent
  function depsSatisfiedDayIdx(item) {
    const deps = depMap.get(String(item.examPlanTopicId)) || [];
    let idx = 0;
    for (const d of deps) idx = Math.max(idx, topicNextAllowedDayIdx.get(String(d)) || 0);
    return idx;
  }

  const unscheduled = [];
  // Stable ordering: within same topic keep Learn->Practice->Revise; overall by ranked topic order already.
  // To place high-priority earlier, iterate in workItems order but allow reserve logic.
  for (const item of workItems) {
    const topicId = String(item.examPlanTopicId);
    // Enforce per-subject exam date
    const subjExam = toDateStr(item.examDate) || exam;
    const lastIdxForSubject = Math.max(0, days.findIndex((d) => d === addDays(subjExam, -1)));
    const subjectLast = subjExam ? Math.min(dayPlans.length - 1, Math.max(0, dayPlans.findIndex((d) => d >= subjExam) === -1 ? dayPlans.length - 1 : dayPlans.findIndex((d) => d >= subjExam) - 1)) : dayPlans.length - 1;

    if (subjectLast < 0) { unscheduled.push(item); continue; }

    let startIdx = Math.max(depsSatisfiedDayIdx(item), topicNextAllowedDayIdx.get(topicId) || 0);

    // Revision reserve: prefer revise/practice in reserve window, prefer learn earlier
    let placed = -1;
    if (item.taskType === "learn") {
      const learnEnd = Math.max(0, Math.min(subjectLast, reserveStartIdx - 1));
      if (learnEnd >= startIdx) placed = placeItem(dayPlans, startIdx, item, config, { revisionOnly: false });
      if (placed === -1 || placed > learnEnd) {
        // if placed after learnEnd or not placed, try to find spot before reserve end; if only in reserve, allow (trade-off)
        if (placed !== -1) {
          // remove and retry constrained? easier: accept and mark; but we already placed. keep.
        } else {
          placed = placeItem(dayPlans, startIdx, item, config);
        }
      }
    } else if (item.taskType === "practice") {
      // can be before or in reserve window (active recall/PYQ practice)
      const practiceStart = Math.max(startIdx, Math.min(reserveStartIdx, Math.floor(subjectLast * 0.3)));
      placed = placeItem(dayPlans, practiceStart, item, config);
      if (placed === -1) placed = placeItem(dayPlans, startIdx, item, config);
    } else {
      // revise: prefer reserve window / later before exam
      const revStart = Math.max(startIdx, reserveStartIdx);
      placed = placeItem(dayPlans, Math.min(revStart, subjectLast), item, config);
      if (placed === -1) placed = placeItem(dayPlans, startIdx, item, config);
    }

    if (placed === -1) {
      unscheduled.push(item);
    } else {
      // advance topic pointer to keep progression order
      topicNextAllowedDayIdx.set(topicId, Math.max(topicNextAllowedDayIdx.get(topicId) || 0, placed));
      // dependents can start after this block's day
      topicNextAllowedDayIdx.set(topicId, Math.max(topicNextAllowedDayIdx.get(topicId) || 0, placed));
    }
  }

  // Flatten generated tasks (future) + preserved
  let seq = 0;
  const generated = [];
  for (const dp of dayPlans) {
    // keep stable order: by priority desc then phase then topic
    const orderedDayTasks = [...dp.tasks].sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (a.phaseIndex !== b.phaseIndex) return a.phaseIndex - b.phaseIndex;
      return String(a.topicName).localeCompare(String(b.topicName));
    });
    for (const item of orderedDayTasks) {
      seq += 1;
      generated.push({
        exam_plan_subject_id: item.examPlanSubjectId,
        exam_plan_topic_id: item.examPlanTopicId,
        task_type: item.taskType, // learn | practice | revise
        scheduled_date: dp.date,
        planned_minutes: item.plannedMinutes,
        priority_snapshot: {
          score: roundInt(item.priorityScore),
          band: item.priorityBand,
          difficulty: item.difficulty,
          topicName: item.topicName,
          phase: item.taskType,
          explanation: item.priority?.explanation || null,
          confidence: item.priority?.confidence ?? null,
          insufficientData: !!item.priority?.insufficientData,
        },
      });
    }
  }

  // Merge preserved (past/completed/missed) - keep them as-is; avoid duplicating same id
  const preservedIds = new Set(preserved.map((t) => String(t.id || "")).filter(Boolean));
  const tasks = [
    ...preserved,
    ...generated.filter((t) => !(t.id && preservedIds.has(String(t.id)))),
  ].sort((a, b) => String(a.scheduled_date).localeCompare(String(b.scheduled_date)) || String(a.task_type).localeCompare(String(b.task_type)));

  const overflowMinutes = unscheduled.reduce((sum, i) => sum + (i.plannedMinutes || 0), 0);
  const insufficientTime = unscheduled.length > 0;
  const tradeOffs = [];
  if (insufficientTime) {
    const byBand = unscheduled.reduce((acc, i) => { acc[i.priorityBand || "P3"] = (acc[i.priorityBand || "P3"] || 0) + 1; return acc; }, {});
    tradeOffs.push(`Insufficient time: ${unscheduled.length} task block(s) (${overflowMinutes} min) could not fit within daily limits/exam dates.`);
    tradeOffs.push(`Unscheduled by priority band: P1=${byBand.P1 || 0}, P2=${byBand.P2 || 0}, P3=${byBand.P3 || 0}. Higher-priority work was scheduled first where possible.`);
    tradeOffs.push("No day was silently overloaded; consider increasing daily hours, extending start date, reducing scope, or moving exam dates.");
  }

  const priorityReliability = summarizePriorityReliability(ranked);
  const explanations = [];
  explanations.push("Schedule generated deterministically from plan inputs, priorities, dependencies, progress, and constraints.");
  explanations.push(`Revision reserve target: ~${reserveDays} day(s) before exam window for revision/practice emphasis.`);
  if (priorityReliability.lessReliable) explanations.push("Some topic priorities are less reliable due to insufficient/unavailable historical or profile data.");
  explanations.push("Priority/importance signals are preparation estimates, not predictions of future exam questions.");

  return ok({
    tasks,
    overflow: {
      isOverflow: insufficientTime,
      overflowMinutes,
      insufficientTime,
      tradeOffs,
      unscheduledCount: unscheduled.length,
      unscheduledByBand: unscheduled.reduce((acc, i) => { acc[i.priorityBand || "P3"] = (acc[i.priorityBand || "P3"] || 0) + 1; return acc; }, {}),
    },
    meta: {
      trigger,
      referenceDate: refDate,
      horizonStart,
      examDate: exam,
      generatedTasks: generated.length,
      preservedTasks: preserved.length,
      days: dayPlans.length,
      dailyCapacityMinutes: perDay,
      revisionReserveDays: reserveDays,
      insufficientTime,
    },
    priorityReliability,
    topicPriorities: ranked.map((t) => ({
      examPlanTopicId: t.id,
      topicName: t.topicName,
      subjectId: t.subject_id ?? t.subjectId ?? null,
      examDate: t.examDate || null,
      priority: t.priority,
    })),
    explanations,
  });
}

export function recalculateSchedule(input = {}) {
  return generateSchedule({ ...input, trigger: input.trigger || "progress_change" });
}
