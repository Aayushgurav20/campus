import { ENGINE_NAMES, RUN_STATUS } from "../../lib/config/constants.js";
import { unavailable } from "../../lib/contracts/result.js";

/**
 * AI Analysis Engine contract (Phase 1 skeleton).
 * Ownership: analysis_runs, questions, mappings, similarity groups, insights, signals, classifications.
 * Execution: protected CLI/job for heavy runs. Uses AI adapter; validates outputs; no schedule/progress writes.
 */

export const analysisEngineContract = Object.freeze({
  name: ENGINE_NAMES.AI_ANALYSIS,
  executionModel: "protected-cli-job",
  owns: Object.freeze([
    "analysis_runs",
    "pyq_questions",
    "pyq_question_topics",
    "pyq_similarity_groups",
    "pyq_similarity_members",
    "topic_ai_insights",
    "topic_pyq_signals",
    "resource_classifications",
  ]),
  mustNot: Object.freeze(["allocate_schedules", "mark_progress", "compute_readiness", "promote_unverified_estimates"]),
  async runAnalysis(_input) {
    return unavailable("AI analysis engine", "not implemented; run via protected job in later phases");
  },
  async getRunStatus(_input) {
    return { ok: true, data: { status: RUN_STATUS.PENDING, implemented: false } };
  },
});
