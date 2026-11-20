import { ENGINE_NAMES, RUN_STATUS } from "../../lib/config/constants.js";
import { unavailable } from "../../lib/contracts/result.js";

/**
 * Resource Discovery Engine contract (Phase 1 skeleton).
 * Ownership: discovery_runs, discovery_pages, discovered resources, pyq_paper candidates.
 * Execution: protected CLI/job only. No LLM. No cross-engine writes.
 */

export const discoveryEngineContract = Object.freeze({
  name: ENGINE_NAMES.DISCOVERY,
  executionModel: "protected-cli-job",
  owns: Object.freeze(["discovery_runs", "discovery_pages", "resources", "pyq_papers_candidates"]),
  mustNot: Object.freeze(["call_llm", "write_plans", "write_tasks", "compute_readiness"]),
  async runDiscovery(_input) {
    return unavailable("Discovery engine", "not implemented; run via protected job in later phases");
  },
  async getRunStatus(_input) {
    return { ok: true, data: { status: RUN_STATUS.PENDING, implemented: false } };
  },
});
