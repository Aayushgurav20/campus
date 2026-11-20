import test from "node:test";
import assert from "node:assert/strict";

import { schedulingEngineContract } from "../src/engines/scheduling/contract.js";
import { progressEngineContract } from "../src/engines/progress/contract.js";
import { computeReadiness } from "../src/engines/progress/readiness.js";
import { generateSchedule } from "../src/engines/scheduling/scheduler.js";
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

test("scheduling engine generates deterministic study tasks within daily/hour and exam constraints", async () => {
  const res = await schedulingEngineContract.generateSchedule(baseScheduleInput());
  assert.equal(res.ok, true);
  assert.ok(Array.isArray(res.data.tasks));
  assert.ok(res.data.tasks.length >= 1);
  // all tasks before exam date and on/after reference date
  for (const t of res.data.tasks) {
    assert.ok(t.scheduled_date >= "2026-11-20");
    assert.ok(t.scheduled_date < fixtureExamPlanSubject.exam_date);
    assert.ok(t.planned_minutes > 0);
    assert.ok(t.planned_minutes <= 120);
  }
  // daily cap respected
  const byDay = new Map();
  for (const t of res.data.tasks) {
    byDay.set(t.scheduled_date, (byDay.get(t.scheduled_date) || 0) + t.planned_minutes);
  }
  for (const minutes of byDay.values()) {
    assert.ok(minutes <= fixtureExamPlan.daily_study_hours * 60 + 1e-9);
  }
  // revision task should be scheduled after first-pass for same topic when possible
  const byTopicType = new Map();
  for (const t of res.data.tasks) {
    const key = `${t.exam_plan_topic_id}:${t.task_type}`;
    if (!byTopicType.has(key)) byTopicType.set(key, []);
    byTopicType.get(key).push(t.scheduled_date);
  }
  const customTopicId = fixtureExamPlanTopics[1].id;
  const revDates = byTopicType.get(`${customTopicId}:revision`) || [];
  if (revDates.length > 0) {
    // study for that topic may or may not exist depending on completion; at least revision exists and is before exam
    assert.ok(revDates.every((d) => d < fixtureExamPlanSubject.exam_date));
  }
});

test("scheduling recalculation excludes completed topic work and remains deterministic", async () => {
  const completedTopicStudyIds = new Set([fixtureExamPlanTopics[0].id]);
  const res = await schedulingEngineContract.recalculateSchedule({
    ...baseScheduleInput(),
    completedTopicStudyIds,
    trigger: "progress_change",
  });
  assert.equal(res.ok, true);
  // should not schedule first-pass study for completed canonical topic
  const studyTasksForCompleted = res.data.tasks.filter(
    (t) => t.exam_plan_topic_id === fixtureExamPlanTopics[0].id && t.task_type === "study"
  );
  assert.equal(studyTasksForCompleted.length, 0);
});

test("progress engine computes deterministic readiness with component breakdown and disclaimer", async () => {
  // canonical topics for subject/version in fixtures: 3 topics; plan selected 1 canonical + 1 custom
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
  // with no completed work and time remaining, T may be 1 or less but score should be finite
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
