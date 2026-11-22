import test from "node:test";
import assert from "node:assert/strict";

import { SUPPORTED_PROGRAMS, PROGRAMS, READINESS_WEIGHTS, PERSONAL_NOTE_LIMITS, ENGINE_NAMES } from "../src/lib/config/constants.js";
import { ok, fail, notImplemented, unavailable } from "../src/lib/contracts/result.js";
import { isSupportedProgram, isSupportedSemester, isPositiveNumber, isValidDateString } from "../src/validation/common.js";
import { validatePersonalNoteFile } from "../src/validation/uploads.js";
import { getPublicConfig } from "../src/lib/config/env.js";
import { discoveryEngineContract } from "../src/engines/discovery/contract.js";
import { analysisEngineContract } from "../src/engines/analysis/contract.js";
import { schedulingEngineContract } from "../src/engines/scheduling/contract.js";
import { progressEngineContract } from "../src/engines/progress/contract.js";
import { getAiAdapterStatus } from "../src/lib/ai/provider-adapter.js";

test("supported programs and constants are defined", () => {
  assert.deepEqual(SUPPORTED_PROGRAMS, [PROGRAMS.BSC_CS, PROGRAMS.BSC_IT]);
  assert.equal(READINESS_WEIGHTS.HIGH_PRIORITY_COMPLETION + READINESS_WEIGHTS.SYLLABUS_COVERAGE + READINESS_WEIGHTS.REVISION_STATUS + READINESS_WEIGHTS.TIME_FEASIBILITY, 1);
  assert.equal(PERSONAL_NOTE_LIMITS.MAX_BYTES, 200 * 1024 * 1024);
  assert.ok(ENGINE_NAMES.DISCOVERY && ENGINE_NAMES.AI_ANALYSIS && ENGINE_NAMES.SCHEDULING && ENGINE_NAMES.PROGRESS);
});

test("personal notes validation allows 65 MB PDF under the 200 MB limit", () => {
  const v = validatePersonalNoteFile({ name: "DM notes pdf.pdf", size: 65 * 1024 * 1024, type: "application/pdf" });
  assert.equal(v.ok, true);
  assert.equal(v.normalized.sizeBytes, 65 * 1024 * 1024);
});

test("result helpers produce stable shapes", () => {
  assert.deepEqual(ok({ a: 1 }), { ok: true, data: { a: 1 } });
  assert.equal(fail("X", "msg").ok, false);
  assert.equal(notImplemented("Thing").error.code, "NOT_IMPLEMENTED");
  assert.equal(unavailable("Thing").error.code, "UNAVAILABLE");
});

test("common validators behave deterministically", () => {
  assert.equal(isSupportedProgram("BSc CS"), true);
  assert.equal(isSupportedProgram("BSc Physics"), false);
  assert.equal(isSupportedSemester(3), true);
  assert.equal(isSupportedSemester(7), false);
  assert.equal(isPositiveNumber(2.5, { max: 24 }), true);
  assert.equal(isPositiveNumber(0), false);
  assert.equal(isValidDateString("2026-11-20"), true);
  assert.equal(isValidDateString("20-11-2026"), false);
});

test("personal note validation enforces type and size", () => {
  const valid = validatePersonalNoteFile({ name: "notes.pdf", size: 1024, type: "application/pdf" });
  assert.equal(valid.ok, true);
  const invalid = validatePersonalNoteFile({ name: "notes.exe", size: PERSONAL_NOTE_LIMITS.MAX_BYTES + 1, type: "application/x-msdownload" });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.length >= 1);
});

test("public config exposes safe feature flags only", () => {
  const cfg = getPublicConfig();
  assert.equal(typeof cfg.nodeEnv, "string");
  assert.equal(typeof cfg.features.aiEnabled, "boolean");
  assert.equal(typeof cfg.features.notesEnabled, "boolean");
  assert.equal("apiKey" in cfg, false);
});

test("engine contracts declare boundaries and safe stubs", async () => {
  assert.equal(discoveryEngineContract.executionModel, "protected-cli-job");
  assert.equal(analysisEngineContract.executionModel, "protected-cli-job");
  assert.equal(schedulingEngineContract.executionModel, "in-process-deterministic");
  assert.equal(progressEngineContract.executionModel, "in-process-deterministic");

  const d = await discoveryEngineContract.getRunStatus({});
  const a = await analysisEngineContract.getRunStatus({});
  assert.equal(d.ok, true);
  assert.equal(a.ok, true);
  assert.equal((await schedulingEngineContract.generateSchedule({})).ok, false);
  const readiness = await progressEngineContract.computeReadiness({});
  assert.equal(readiness.ok, true);
  assert.equal(readiness.data.available, false);
});

test("AI adapter is server-only and disabled by default", () => {
  const status = getAiAdapterStatus();
  assert.equal(status.serverOnly, true);
  assert.equal(status.implemented, false);
});
