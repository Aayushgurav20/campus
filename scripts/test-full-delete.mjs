import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { deleteExamPlan, updateExamPlanStatus } from "../src/services/plan-service.js";

const envText = readFileSync(".env.local", "utf8");
const env = {};
for (const line of envText.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const idx = trimmed.indexOf("=");
  if (idx !== -1) {
    env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
}
process.env.SUPABASE_URL = env.SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

const sessionId = 'c44ac337-3793-41af-87f2-b682e95b8926';

async function main() {
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

  // Get a real subject
  const { data: subject } = await supabase.from("subjects").select("id").limit(1).single();

  // Create test plan
  const { data: plan } = await supabase.from("exam_plans").insert({
    session_id: sessionId,
    name: "Full Test Plan",
    daily_study_hours: 2,
    start_date: "2026-11-20",
    revision_ratio: 0.2,
  }).select("*").single();
  console.log("Created plan:", plan.id);

  // 1. Add plan subject
  const { data: planSubject, error: sErr } = await supabase.from("exam_plan_subjects").insert({
    exam_plan_id: plan.id,
    session_id: sessionId,
    subject_id: subject.id,
    exam_date: "2026-12-01",
  }).select("*").single();
  console.log("Plan subject err:", sErr);

  // 2. Add plan topic
  const { data: planTopic, error: tErr } = await supabase.from("exam_plan_topics").insert({
    exam_plan_id: plan.id,
    session_id: sessionId,
    exam_plan_subject_id: planSubject.id,
    custom_title: "Topic 1",
    is_canonical: false,
  }).select("*").single();
  console.log("Plan topic err:", tErr);

  // 3. Add schedule version
  const { data: schedVer, error: svErr } = await supabase.from("schedule_versions").insert({
    exam_plan_id: plan.id,
    version_no: 1,
    reference_date: "2026-11-20",
  }).select("*").single();
  console.log("Sched ver err:", svErr);

  // 4. Add study task
  const { data: task, error: taskErr } = await supabase.from("study_tasks").insert({
    schedule_version_id: schedVer.id,
    exam_plan_id: plan.id,
    session_id: sessionId,
    exam_plan_subject_id: planSubject.id,
    exam_plan_topic_id: planTopic.id,
    task_type: "study",
    scheduled_date: "2026-11-21",
    planned_minutes: 60,
  }).select("*").single();
  console.log("Study task err:", taskErr);

  // 5. Add study task event
  const { data: event, error: evErr } = await supabase.from("study_task_events").insert({
    study_task_id: task.id,
    exam_plan_id: plan.id,
    session_id: sessionId,
    event_type: "completed",
  }).select("*").single();
  console.log("Task event err:", evErr);

  // Test delete on this plan that has all child tables!
  console.log("Attempting to delete plan with full hierarchy...");
  const delRes = await deleteExamPlan(sessionId, plan.id);
  console.log("Delete result:", delRes);
}

main().catch(console.error);
