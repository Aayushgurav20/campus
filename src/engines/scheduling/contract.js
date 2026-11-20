import { ENGINE_NAMES } from "../../lib/config/constants.js";
import { notImplemented } from "../../lib/contracts/result.js";

/**
 * Scheduling Engine contract (Phase 1 skeleton).
 * Ownership: schedule_versions, study_tasks.
 * Deterministic only: no AI calls, no network/provider imports, no progress/readiness writes.
 */

export const schedulingEngineContract = Object.freeze({
  name: ENGINE_NAMES.SCHEDULING,
  executionModel: "in-process-deterministic",
  owns: Object.freeze(["schedule_versions", "study_tasks"]),
  mustNot: Object.freeze(["call_ai", "write_progress_events", "write_readiness", "alter_verified_analysis"]),
  async generateSchedule(_input) {
    return notImplemented("Scheduling engine.generateSchedule");
  },
  async recalculateSchedule(_input) {
    return notImplemented("Scheduling engine.recalculateSchedule");
  },
});
