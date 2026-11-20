#!/usr/bin/env node
/**
 * Protected AI Analysis job entrypoint (Phase 1 placeholder).
 * Intended: operator/cron-invoked CLI job for PYQ analysis/classification; lock-protected, idempotent.
 * No PDF extraction or live AI calls implemented in Phase 1.
 */

import { analysisEngineContract } from "../engines/analysis/contract.js";

async function main() {
  const result = await analysisEngineContract.runAnalysis({ argv: process.argv.slice(2) });
  console.log(JSON.stringify({ job: "analysis", ...result }, null, 2));
  process.exit(result.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(JSON.stringify({ job: "analysis", ok: false, error: { code: "JOB_CRASH", message: err.message } }, null, 2));
  process.exit(1);
});
