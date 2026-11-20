/**
 * Deterministic schedule generation/recalculation (SB-11..SB-24, SB-28..SB-33).
 * Pure functions only: no AI/network/DB access, no progress/readiness writes.
 */

import { ok, fail } from "../../lib/contracts/result.js";
import { rankPlanTopics } from "./priority.js";

const MIN_BLOCK_MIN = 30;
const MAX_BLOCK_MIN = 120;
const DEFAULT_TOPIC_MINUTES = 60;
const DEFAULT_REVISION_FRACTION = 0.3;

function toDateStr(d) {
  if (!d) return null;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const d = new Date(`${toDateStr(dateStr)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetweenInclusive(startStr, endStr) {
  const s = new Date(`${toDateStr(startStr)}T00:00:00Z`);
  const e = new Date(`${toDateStr(endStr)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return [];
  if (e < s) return [];
  const out = [];
  for (let cur = new Date(s); cur <= e; cur.setUTCDate(cur.getUTCDate() + 1)) {
    out.push(cur.toISOString().slice(0, 10));
  }
  return out;
}

function clampMinutes(min, max, value) {
  return Math.max(min, Math.min(max, value));
}

function isCompletedTask(task, completedTaskIds) {
  const id = task?.id || task?.study_task_id || task?.taskId;
  if (!id) return false;
  return completedTaskIds.has(id);
}

function topicKey(topic) {
  return topic.id || topic.exam_plan_topic_id || topic.examPlanTopicId || topic.syllabus_topic_id || topic.syllabusTopicId || topic.custom_title || topic.name;
}

function normalizeInput(input = {}) {
  const plan = input.plan || {};
  const subjects = Array.isArray(input.subjects) ? input.subjects : [];
  const topics = Array.isArray(input.topics || input.planTopics) ? (input.topics || input.planTopics) : [];
  const referenceDate = toDateStr(input.referenceDate || input.reference_date || plan.start_date || plan.startDate || new Date());
  const dailyStudyHours = Number(plan.daily_study_hours ?? plan.dailyStudyHours);
  const revisionRatio = Math.min(0.95, Math.max(0, Number(plan.revision_ratio ?? plan.revisionRatio ?? 0.2)));
  return { plan, subjects, topics, referenceDate, dailyStudyHours, revisionRatio };
}

function buildTopicWorkItems({ topics, subjects, referenceDate, topicSignals = {}, topicInsights = {}, completedTopicStudyIds = new Set(), completedTopicRevisionIds = new Set() }) {
  const subjectByPlanSubjectId = new Map();
  for (const s of subjects) {
    const id = s.id || s.exam_plan_subject_id || s.examPlanSubjectId;
    if (id) subjectByPlanSubjectId.set(id, s);
  }

  const ranked = rankPlanTopics(topics.map((t) => {
    const subjKey = t.exam_plan_subject_id || t.examPlanSubjectId;
    const subj = subjectByPlanSubjectId.get(subjKey) || {};
    const sid = t.syllabus_topic_id || t.syllabusTopicId;
    const signal = sid ? (topicSignals[sid] || {}) : {};
    const insight = sid ? (topicInsights[sid] || {}) : {};
    return {
      ...t,
      examDate: subj.exam_date || subj.examDate || t.examDate || null,
      subjectId: subj.subject_id || subj.subjectId || null,
      verifiedFrequency: signal.frequency_count ?? 0,
      aiImportance: insight.importance_recommendation ?? 0,
      topicName: t.custom_title || t.name || t.topicName || "Topic",
    };
  }), { referenceDate });

  const items = [];
  for (const t of ranked) {
    const tId = t.id || t.exam_plan_topic_id || t.examPlanTopicId;
    const examDate = toDateStr(t.examDate);
    if (examDate && referenceDate && examDate <= referenceDate) continue; // past/today exam -> not schedulable for future (SB-3,17)
    const est = Number.isFinite(Number(t.estimated_minutes ?? t.estimatedMinutes)) ? Number(t.estimated_minutes ?? t.estimatedMinutes) : DEFAULT_TOPIC_MINUTES;
    const studyMinutes = Math.max(MIN_BLOCK_MIN, Math.round(est));
    const revReq = Boolean(t.revision_required ?? t.revisionRequired);
    const revMinutes = revReq ? Math.max(MIN_BLOCK_MIN, Math.round(studyMinutes * DEFAULT_REVISION_FRACTION)) : 0;
    const studyDone = completedTopicStudyIds.has(tId);
    const revDone = completedTopicRevisionIds.has(tId);
    items.push({
      topic: t,
      topicId: tId,
      examPlanSubjectId: t.exam_plan_subject_id || t.examPlanSubjectId || null,
      examDate,
      studyMinutes,
      revisionMinutes: revMinutes,
      revisionRequired: revReq,
      studyDone,
      revisionDone: revDone,
      priority: t.priority,
    });
  }
  return items;
}

function splitIntoBlocks(totalMinutes) {
  let remaining = Math.max(0, Math.round(totalMinutes));
  const blocks = [];
  while (remaining > 0) {
    if (remaining <= MAX_BLOCK_MIN) {
      // if very small tail < 30, merge into previous when possible
      if (remaining < MIN_BLOCK_MIN && blocks.length > 0) {
        blocks[blocks.length - 1] += remaining;
      } else {
        blocks.push(Math.max(remaining, Math.min(MIN_BLOCK_MIN, remaining || MIN_BLOCK_MIN)));
      }
      break;
    }
    // prefer 60-ish blocks but keep within bounds
    let take = 60;
    if (remaining - take < MIN_BLOCK_MIN) take = remaining - MIN_BLOCK_MIN; // avoid tiny remainder
    take = clampMinutes(MIN_BLOCK_MIN, MAX_BLOCK_MIN, take);
    blocks.push(take);
    remaining -= take;
  }
  // normalize: ensure each block >=30 unless single tiny task (clamp up not ideal but keeps validity)
  return blocks.map((b) => Math.max(MIN_BLOCK_MIN, b));
}

function createDayState(dates, dailyMinutes) {
  const map = new Map();
  for (const d of dates) {
    map.set(d, {
      date: d,
      capacity: dailyMinutes,
      used: 0,
      byTopicMinutes: new Map(),
      tasks: [],
    });
  }
  return map;
}

function canPlace(dayState, topicId, minutes) {
  if (!dayState) return false;
  if (dayState.used + minutes > dayState.capacity + 1e-9) return false;
  // SB-15: not more than 50% of day to single topic unless only remaining topic (handled by caller context loosely)
  const topicUsed = dayState.byTopicMinutes.get(topicId) || 0;
  const after = topicUsed + minutes;
  if (after > dayState.capacity * 0.5 + 1e-9) return "SOFT_LIMIT";
  return true;
}

function placeBlock(dayState, topicId, task) {
  dayState.tasks.push(task);
  dayState.used += task.planned_minutes;
  dayState.byTopicMinutes.set(topicId, (dayState.byTopicMinutes.get(topicId) || 0) + task.planned_minutes);
}

export function generateSchedule(input = {}) {
  const { plan, subjects, topics, referenceDate, dailyStudyHours, revisionRatio } = normalizeInput(input);
  if (!referenceDate) return fail("INVALID_INPUT", "referenceDate is required.");
  if (!Number.isFinite(dailyStudyHours) || dailyStudyHours <= 0 || dailyStudyHours > 24) {
    return fail("INVALID_INPUT", "dailyStudyHours must be > 0 and <= 24.");
  }
  if (!Array.isArray(subjects) || subjects.length === 0) {
    return fail("INVALID_INPUT", "At least one subject with exam date is required.");
  }

  const dailyMinutes = Math.round(dailyStudyHours * 60);
  const examDates = subjects.map((s) => toDateStr(s.exam_date || s.examDate)).filter(Boolean).sort();
  const lastSchedulableDay = examDates.length ? addDays(examDates[examDates.length - 1], -1) : null;
  if (!lastSchedulableDay || lastSchedulableDay < referenceDate) {
    return ok({
      scheduleVersion: { reference_date: referenceDate, trigger: input.trigger || "initial" },
      tasks: [],
      overflow: { unscheduled: [], reason: "NO_AVAILABLE_DAYS" },
      summary: { generated: 0, days: 0 },
    });
  }

  const allDates = daysBetweenInclusive(referenceDate, lastSchedulableDay);
  const days = createDayState(allDates, dailyMinutes);

  const completedTopicStudyIds = new Set(input.completedTopicStudyIds || []);
  const completedTopicRevisionIds = new Set(input.completedTopicRevisionIds || []);
  // derive from completed tasks if provided
  if (Array.isArray(input.completedTasks)) {
    for (const t of input.completedTasks) {
      const tid = t.exam_plan_topic_id || t.examPlanTopicId;
      const type = t.task_type || t.taskType || "study";
      if (!tid) continue;
      if (type === "revision") completedTopicRevisionIds.add(tid); else completedTopicStudyIds.add(tid);
    }
  }

  const items = buildTopicWorkItems({
    topics,
    subjects,
    referenceDate,
    topicSignals: input.topicSignals || {},
    topicInsights: input.topicInsights || {},
    completedTopicStudyIds,
    completedTopicRevisionIds,
  });

  const tasks = [];
  const overflow = { firstPass: [], revision: [] };
  const firstPassLastDateByTopic = new Map();

  function availableDatesForSubject(examDate, afterDate = null) {
    if (!examDate) return [];
    const end = addDays(examDate, -1);
    let start = referenceDate;
    if (afterDate && afterDate >= start) start = addDays(afterDate, 0);
    if (end < start) return [];
    return daysBetweenInclusive(start, end).filter((d) => days.has(d));
  }

  // Phase 1: first-pass study (priority order). Reserve revision by capping study placement to (1-ratio) of day unless no revision needs remain/capacity tight handling later.
  for (const item of items) {
    if (item.studyDone) {
      firstPassLastDateByTopic.set(item.topicId, referenceDate); // already done before/at ref
      continue;
    }
    const dates = availableDatesForSubject(item.examDate);
    if (dates.length === 0) { overflow.firstPass.push({ topicId: item.topicId, reason: "NO_DAYS_BEFORE_EXAM", minutes: item.studyMinutes }); continue; }

    const blocks = splitIntoBlocks(item.studyMinutes);
    let remainingBlocks = [...blocks];
    for (const date of dates) {
      if (remainingBlocks.length === 0) break;
      const day = days.get(date);
      // study bucket: leave revisionRatio portion for revision-capable use (SB-21) but allow use if day would be wasted? keep simple: cap study fill to daily*(1-revisionRatio) initially.
      const studyCap = dailyMinutes * (1 - revisionRatio);
      while (remainingBlocks.length > 0) {
        const block = remainingBlocks[0];
        const topicUsed = day.byTopicMinutes.get(item.topicId) || 0;
        const overSoft = topicUsed + block > dailyMinutes * 0.5 + 1e-9;
        const onlyThisTopicRemainingToday = (day.capacity - day.used) <= block + 1e-9; // rough
        if (overSoft && !onlyThisTopicRemainingToday) break; // try next day to satisfy SB-15 when possible
        if (day.used + block > day.capacity + 1e-9) break;
        if (day.used + block > studyCap + 1e-9 && (item.revisionRequired || topics.some(t => (t.revision_required||t.revisionRequired)))) {
          // respect revision reserve in first phase
          break;
        }
        const task = {
          exam_plan_topic_id: item.topicId,
          exam_plan_subject_id: item.examPlanSubjectId,
          task_type: "study",
          scheduled_date: date,
          planned_minutes: block,
          priority_snapshot: item.priority?.components || null,
        };
        placeBlock(day, item.topicId, task);
        tasks.push(task);
        firstPassLastDateByTopic.set(item.topicId, date);
        remainingBlocks.shift();
      }
    }
    // second pass for this topic: if blocked by revision reserve/soft limit, try again allowing fuller use (still respecting hard limits) to avoid unnecessary overflow
    if (remainingBlocks.length > 0) {
      for (const date of dates) {
        if (remainingBlocks.length === 0) break;
        const day = days.get(date);
        while (remainingBlocks.length > 0) {
          const block = remainingBlocks[0];
          if (day.used + block > day.capacity + 1e-9) break;
          const topicUsed = day.byTopicMinutes.get(item.topicId) || 0;
          const overSoft = topicUsed + block > dailyMinutes * 0.5 + 1e-9;
          const onlyRemaining = (dailyMinutes - day.used) <= block * 1.5; // heuristic allow if little else fits
          if (overSoft && !onlyRemaining) break;
          const task = {
            exam_plan_topic_id: item.topicId,
            exam_plan_subject_id: item.examPlanSubjectId,
            task_type: "study",
            scheduled_date: date,
            planned_minutes: block,
            priority_snapshot: item.priority?.components || null,
          };
          placeBlock(day, item.topicId, task);
          tasks.push(task);
          firstPassLastDateByTopic.set(item.topicId, date);
          remainingBlocks.shift();
        }
      }
    }
    if (remainingBlocks.length > 0) {
      overflow.firstPass.push({ topicId: item.topicId, reason: "INSUFFICIENT_CAPACITY", minutes: remainingBlocks.reduce((a,b)=>a+b,0) });
    }
  }

  // Phase 2: revision tasks (after first-pass, before exam), prioritise high-priority topics
  const revisionCandidates = items
    .filter((i) => i.revisionRequired && !i.revisionDone && (i.studyDone || firstPassLastDateByTopic.has(i.topicId)))
    .sort((a,b) => b.priority.priorityScore - a.priority.priorityScore);

  for (const item of revisionCandidates) {
    const after = firstPassLastDateByTopic.get(item.topicId) || referenceDate;
    const dates = availableDatesForSubject(item.examDate, addDays(after, 1));
    // if cannot be after, try same day after? schedule is day-granular, allow same day only if afterDate==date and we can treat as later block; easier allow >= after+1, else try >=after
    const candidateDates = dates.length ? dates : availableDatesForSubject(item.examDate, after);
    if (candidateDates.length === 0) { overflow.revision.push({ topicId: item.topicId, reason: "NO_DAYS_BEFORE_EXAM", minutes: item.revisionMinutes }); continue; }
    let remaining = item.revisionMinutes;
    const blocks = splitIntoBlocks(remaining);
    let remBlocks = [...blocks];
    for (const date of candidateDates) {
      if (remBlocks.length === 0) break;
      const day = days.get(date);
      while (remBlocks.length > 0) {
        const block = remBlocks[0];
        if (day.used + block > day.capacity + 1e-9) break;
        const task = {
          exam_plan_topic_id: item.topicId,
          exam_plan_subject_id: item.examPlanSubjectId,
          task_type: "revision",
          scheduled_date: date,
          planned_minutes: block,
          priority_snapshot: item.priority?.components || null,
        };
        placeBlock(day, item.topicId, task);
        tasks.push(task);
        remBlocks.shift();
      }
    }
    if (remBlocks.length > 0) {
      overflow.revision.push({ topicId: item.topicId, reason: "INSUFFICIENT_CAPACITY", minutes: remBlocks.reduce((a,b)=>a+b,0) });
    }
  }

  // deterministic sort: date, task_type (study before revision same day?), then priority desc not stored on task except snapshot; keep insertion stable per date
  tasks.sort((a, b) => {
    if (a.scheduled_date !== b.scheduled_date) return a.scheduled_date < b.scheduled_date ? -1 : 1;
    if (a.task_type !== b.task_type) return a.task_type === "study" ? -1 : 1;
    return 0;
  });

  const overflowTotal = overflow.firstPass.length + overflow.revision.length;
  return ok({
    scheduleVersion: {
      reference_date: referenceDate,
      trigger: input.trigger || "initial",
      inputs_snapshot: {
        daily_study_hours: dailyStudyHours,
        revision_ratio: revisionRatio,
        subject_count: subjects.length,
        topic_count: topics.length,
      },
      overflow_summary: overflowTotal ? overflow : null,
    },
    tasks,
    overflow,
    summary: {
      generatedTasks: tasks.length,
      days: allDates.length,
      hasOverflow: overflowTotal > 0,
    },
  });
}

export function recalculateSchedule(input = {}) {
  // SB-28..SB-33: pending work only across remaining days, preserve completion history.
  return generateSchedule({ ...input, trigger: input.trigger || "progress_change" });
}
