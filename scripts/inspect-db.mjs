import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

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

const supabaseUrl = env.SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

console.log("Supabase URL:", supabaseUrl);
const supabase = createClient(supabaseUrl, serviceKey);

async function main() {
  const { data: sessions, error: sessErr } = await supabase.from("sessions").select("*").limit(5);
  console.log("Sessions count:", sessions?.length, "Error:", sessErr);

  const { data: plans, error: planErr } = await supabase.from("exam_plans").select("*");
  console.log("Exam plans:", plans, "Error:", planErr);

  if (plans && plans.length > 0) {
    for (const plan of plans) {
      const { data: subjects } = await supabase.from("exam_plan_subjects").select("id").eq("exam_plan_id", plan.id);
      const { data: topics } = await supabase.from("exam_plan_topics").select("id").eq("exam_plan_id", plan.id);
      const { data: versions } = await supabase.from("schedule_versions").select("id").eq("exam_plan_id", plan.id);
      const { data: tasks } = await supabase.from("study_tasks").select("id").eq("exam_plan_id", plan.id);
      const { data: events } = await supabase.from("study_task_events").select("id").eq("exam_plan_id", plan.id);
      const { data: snapshots } = await supabase.from("readiness_snapshots").select("id").eq("exam_plan_id", plan.id);
      console.log(`Plan ${plan.id} (${plan.name}):`, {
        subjects: subjects?.length,
        topics: topics?.length,
        schedule_versions: versions?.length,
        study_tasks: tasks?.length,
        events: events?.length,
        snapshots: snapshots?.length,
      });
    }
  }
}

main().catch(console.error);
