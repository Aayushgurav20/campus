import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { updateExamPlanStatus, deleteExamPlan } from "../src/services/plan-service.js";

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
  
  // Create a temporary plan in the session
  const { data: testPlan, error: createErr } = await supabase.from("exam_plans").insert({
    session_id: sessionId,
    name: "Temporary Test Plan",
    daily_study_hours: 1,
    start_date: "2026-11-20",
    revision_ratio: 0.2,
  }).select("*").single();

  if (createErr) {
    console.error("Failed to create test plan:", createErr);
    return;
  }
  console.log("Created test plan:", testPlan.id);

  // Add a readiness snapshot to it
  const { error: snapErr } = await supabase.from("readiness_snapshots").insert({
    exam_plan_id: testPlan.id,
    session_id: sessionId,
    score: 50,
    reference_date: "2026-11-20",
  });
  console.log("Added snapshot error:", snapErr);

  // Test 1: updateExamPlanStatus
  console.log("Testing updateExamPlanStatus to 'completed'...");
  const updateRes = await updateExamPlanStatus(sessionId, testPlan.id, "completed");
  console.log("updateExamPlanStatus result:", updateRes);

  // Test 2: deleteExamPlan
  console.log("Testing deleteExamPlan...");
  const deleteRes = await deleteExamPlan(sessionId, testPlan.id);
  console.log("deleteExamPlan result:", deleteRes);
}

main().catch(console.error);
