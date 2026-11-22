import test from "node:test";
import assert from "node:assert/strict";

import { schedulingEngineContract } from "../src/engines/scheduling/contract.js";
import { progressEngineContract } from "../src/engines/progress/contract.js";
import { computeReadiness } from "../src/engines/progress/readiness.js";
import { generateSchedule } from "../src/engines/scheduling/scheduler.js";
import { computePriority } from "../src/engines/scheduling/priority.js";
import {
  fixtureExamPlan,
  fixtureExamPlanSubject,
  fixtureExamPlanTopics,
  fixtureSession,
} from "../src/data/fixtures/session.js";
import { fixtureSyllabusTopics } from "../src/data/fixtures/syllabus.js";

function baseScheduleInput(overrides = {}) {
  return {
    plan: { ...fixtureExamPlan },
    subjects: [{ ...fixtureExamPlanSubject }],
    topics: fixtureExamPlanTopics.map((t) => ({ ...t, topicName: t.custom_title || "Canonical Topic" })),
    referenceDate: "2026-11-20",
    ...overrides,
  };
}

test("priority engine computes deterministic 4-factor scores with normalization and bands", () => {
  const p = computePriority({
    signal: { frequency_count: 5, papers_count: 8, latest_exam_year: 2025, coverage_confidence: 0.8 },
    aiInsight: { importance_recommendation: 0.7, confidence: 0.6 },
    studentWeakness: 80,
    referenceDate: "2026-11-20",
    examDate: "2026-12-10",
    config: {},
  });
  assert.equal(Number.isFinite(p.score), true);
  assert.ok(p.score >= 0 && p.score <= 100);
  assert.ok(["P1", "P2", "P3"].includes(p.band));
  assert.ok(p.components?.pyqFrequency?.available === true);
  assert.ok(p.components?.studentWeakness?.available === true);
  assert.ok(p.components?.marksDistribution?.available === false); // unavailable in this input
  assert.match(p.meta?.disclaimer || "", /not a prediction/i);

  const p2 = computePriority({
    signal: { frequency_count: 5, papers_count: 8, latest_exam_year: 2025, coverage_confidence: 0.8 },
    aiInsight: { importance_recommendation: 0.7, confidence: 0.6 },
    studentWeakness: 80,
    referenceDate: "2026-11-20",
    examDate: "2026-12-10",
    config: {},
  });
  assert.equal(p.score, p2.score);
  assert.equal(p.band, p2.band);
});

test("scheduling engine generates deterministic Learn/Practice/Revise tasks within constraints", async () => {
  const input = baseScheduleInput();
  const res1 = await schedulingEngineContract.generateSchedule(input);
  const res2 = await schedulingEngineContract.generateSchedule(input);
  assert.equal(res1.ok, true);
  assert.equal(res2.ok, true);
  assert.ok(Array.isArray(res1.data.tasks));
  assert.ok(res1.data.tasks.length >= 1);
  assert.deepEqual(
    res1.data.tasks.map((t) => [t.exam_plan_topic_id, t.task_type, t.scheduled_date, t.planned_minutes]),
    res2.data.tasks.map((t) => [t.exam_plan_topic_id, t.task_type, t.scheduled_date, t.planned_minutes])
  );

  const allowedTypes = new Set(["learn", "practice", "revise", "study", "revision"]);
  for (const t of res1.data.tasks) {
    assert.ok(t.scheduled_date >= "2026-11-20");
    assert.ok(t.scheduled_date < fixtureExamPlanSubject.exam_date);
    assert.ok(t.planned_minutes > 0);
    assert.ok(t.planned_minutes <= 120);
    assert.ok(allowedTypes.has(String(t.task_type)));
    assert.ok(t.priority_snapshot && (t.priority_snapshot.band || t.priority_snapshot.priorityBand));
  }

  // daily cap respected
  const byDay = new Map();
  for (const t of res1.data.tasks) {
    byDay.set(t.scheduled_date, (byDay.get(t.scheduled_date) || 0) + t.planned_minutes);
  }
  for (const minutes of byDay.values()) {
    assert.ok(minutes <= fixtureExamPlan.daily_study_hours * 60 + 1e-9);
  }

  // topic requiring revision should get revise/practice-relevant work before exam
  const customTopicId = fixtureExamPlanTopics[1].id;
  const customTasks = res1.data.tasks.filter((t) => t.exam_plan_topic_id === customTopicId);
  assert.ok(customTasks.length >= 1);
  assert.ok(customTasks.some((t) => t.task_type === "revise" || t.task_type === "practice"));
});

test("scheduling recalculation excludes completed topic new-learning work deterministically", async () => {
  const completedTopicStudyIds = new Set([fixtureExamPlanTopics[0].id]);
  const res = await schedulingEngineContract.recalculateSchedule({
    ...baseScheduleInput(),
    completedTopicStudyIds,
    trigger: "progress_change",
  });
  assert.equal(res.ok, true);
  // should not schedule new learning/practice/study for completed topic
  const newWorkForCompleted = res.data.tasks.filter(
    (t) => t.exam_plan_topic_id === fixtureExamPlanTopics[0].id && ["learn", "practice", "study"].includes(String(t.task_type))
  );
  assert.equal(newWorkForCompleted.length, 0);
});

test("progress engine computes deterministic readiness with component breakdown and disclaimer", async () => {
  const result = await progressEngineContract.computeReadiness({
    plan: fixtureExamPlan,
    subjects: [fixtureExamPlanSubject],
    planTopics: fixtureExamPlanTopics,
    canonicalTopics: fixtureSyllabusTopics,
    tasks: [],
    taskEvents: [],
    referenceDate: "2026-11-20",
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.available, true);
  assert.equal(typeof result.data.score, "number");
  assert.ok(result.data.score >= 0 && result.data.score <= 100);
  assert.ok(result.data.components);
  assert.ok("H" in result.data.components && "C" in result.data.components && "R" in result.data.components && "T" in result.data.components);
  assert.ok("C_selected" in result.data.components);
  assert.match(result.data.disclaimer, /not a prediction or guarantee/i);
  assert.equal(Number.isFinite(result.data.score), true);
});

test("readiness reports not available when no topics/canonical basis exists", () => {
  const result = computeReadiness({
    plan: { daily_study_hours: 2 },
    subjects: [],
    planTopics: [],
    canonicalTopics: [],
    referenceDate: "2026-11-20",
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.available, false);
  assert.equal(result.data.score, null);
});

test("progress engine validates task event payloads", async () => {
  const bad = await progressEngineContract.recordTaskEvent({});
  assert.equal(bad.ok, false);
  const good = await progressEngineContract.recordTaskEvent({
    taskId: "t1",
    examPlanId: fixtureExamPlan.id,
    sessionId: fixtureSession.id,
    eventType: "completed",
  });
  assert.equal(good.ok, true);
  assert.equal(good.data.event.event_type, "completed");
  assert.equal(good.data.event.study_task_id, "t1");
});

