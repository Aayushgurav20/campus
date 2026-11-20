#!/usr/bin/env node
/**
 * Protected Resource Discovery job entrypoint (Phase 1 placeholder).
 * Intended: operator/cron-invoked CLI job; lock-protected, idempotent, status-reporting.
 * No E-next crawling or LLM calls implemented in Phase 1.
 */

import { discoveryEngineContract } from "../engines/discovery/contract.js";

async function main() {
  const result = await discoveryEngineContract.runDiscovery({ argv: process.argv.slice(2) });
  console.log(JSON.stringify({ job: "discovery", ...result }, null, 2));
  process.exit(result.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(JSON.stringify({ job: "discovery", ok: false, error: { code: "JOB_CRASH", message: err.message } }, null, 2));
  process.exit(1);
});
