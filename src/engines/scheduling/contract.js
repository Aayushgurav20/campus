import { ENGINE_NAMES } from "../../lib/config/constants.js";
import { fail } from "../../lib/contracts/result.js";
import { generateSchedule, recalculateSchedule } from "./scheduler.js";
import { computePriority, rankPlanTopics, selectHighPriorityTopics } from "./priority.js";

/**
 * Scheduling Engine contract.
 * Ownership: schedule_versions, study_tasks.
 * Deterministic only: no AI calls, no network/provider imports, no progress/readiness writes.
 */

export const schedulingEngineContract = Object.freeze({
  name: ENGINE_NAMES.SCHEDULING,
  executionModel: "in-process-deterministic",
  owns: Object.freeze(["schedule_versions", "study_tasks"]),
  mustNot: Object.freeze(["call_ai", "write_progress_events", "write_readiness", "alter_verified_analysis"]),

  async generateSchedule(input = {}) {
    try {
      const result = generateSchedule(input);
      return result;
    } catch (err) {
      return fail("SCHEDULING_FAILED", "Schedule generation failed.", { message: err?.message });
    }
  },

  async recalculateSchedule(input = {}) {
    try {
      return recalculateSchedule(input);
    } catch (err) {
      return fail("SCHEDULING_FAILED", "Schedule recalculation failed.", { message: err?.message });
    }
  },

  // Pure helpers (explainable/deterministic)
  computePriority,
  rankPlanTopics,
  selectHighPriorityTopics,
});
