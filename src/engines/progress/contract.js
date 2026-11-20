import { ENGINE_NAMES } from "../../lib/config/constants.js";
import { notImplemented } from "../../lib/contracts/result.js";

/**
 * Progress Engine contract (Phase 1 skeleton).
 * Ownership: study_task_events, readiness_snapshots (and progress state as defined).
 * Deterministic only: no AI calls, no schedule generation/reallocation.
 */

export const progressEngineContract = Object.freeze({
  name: ENGINE_NAMES.PROGRESS,
  executionModel: "in-process-deterministic",
  owns: Object.freeze(["study_task_events", "readiness_snapshots", "task_progress_state"]),
  mustNot: Object.freeze(["generate_schedule", "call_ai", "alter_analysis"]),
  async recordTaskEvent(_input) {
    return notImplemented("Progress engine.recordTaskEvent");
  },
  async computeReadiness(_input) {
    return notImplemented("Progress engine.computeReadiness");
  },
});
