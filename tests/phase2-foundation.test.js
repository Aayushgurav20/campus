import test from "node:test";
import assert from "node:assert/strict";

import { getDbStatus } from "../src/lib/db/client.js";
import { getSupabaseKeyUsagePolicy } from "../src/lib/db/supabase.js";
import { getTableOwner, isSessionScopedTable } from "../src/lib/db/schema.js";
import { assertSessionScope, assertPlanScope } from "../src/lib/db/scoping.js";
import { buildPersonalNoteStoragePath, getNotesStorageStatus } from "../src/lib/storage/notes-storage.js";
import { getSessionConfig, hashSessionToken, buildSessionCookie, getSessionTokenFromRequest } from "../src/lib/session/session.js";
import { catalogRepository } from "../src/lib/db/repositories/catalog-repository.js";
import { schedulingRepository } from "../src/lib/db/repositories/scheduling-repository.js";
import { progressRepository } from "../src/lib/db/repositories/progress-repository.js";
import { notesRepository } from "../src/lib/db/repositories/notes-repository.js";
import { fixturePrograms, fixtureSubjects } from "../src/data/fixtures/catalog.js";
import { fixtureSyllabusTopics, fixtureSyllabusVersions } from "../src/data/fixtures/syllabus.js";
import { fixtureSession, fixtureExamPlan, fixtureExamPlanTopics } from "../src/data/fixtures/session.js";
import { fixtureResource, fixturePersonalNote } from "../src/data/fixtures/resources.js";
import { fixtureTopicSignal, fixtureQuestionTopicMapping } from "../src/data/fixtures/analysis.js";

test("db scaffolding reports Supabase readiness and key policy without exposing secrets", () => {
  const status = getDbStatus();
  assert.equal(status.provider, "supabase-postgres");
  assert.equal(status.readyForCredentials, true);
  assert.equal(typeof status.configured, "boolean");
  const policy = getSupabaseKeyUsagePolicy();
  assert.match(policy.serviceRoleKey, /server-only/i);
  assert.match(policy.sessionScoping, /mandatory/i);
  assert.equal("serviceRoleKey" in status, false);
  assert.equal("anonKey" in status, false);
});

test("schema ownership and session scoping metadata are defined", () => {
  assert.equal(getTableOwner("resources"), "resource_discovery");
  assert.equal(getTableOwner("resource_classifications"), "ai_analysis");
  assert.equal(getTableOwner("study_tasks"), "scheduling");
  assert.equal(getTableOwner("readiness_snapshots"), "progress");
  assert.equal(isSessionScopedTable("exam_plans"), true);
  assert.equal(isSessionScopedTable("programs"), false);
});

test("scoping guards reject missing session/plan context", () => {
  assert.equal(assertSessionScope("").ok, false);
  assert.equal(assertSessionScope("session-1").ok, true);
  assert.equal(assertPlanScope("session-1", "").ok, false);
  assert.equal(assertPlanScope("session-1", "plan-1").ok, true);
});

test("notes storage conventions are session-scoped and private", () => {
  const path = buildPersonalNoteStoragePath({ sessionId: "s1", noteId: "n1", filename: "Unit 1.pdf" });
  assert.equal(path, "notes/s1/n1/Unit_1.pdf");
  const status = getNotesStorageStatus();
  assert.equal(status.privateOnly, true);
  assert.equal(status.sessionScoped, true);
  assert.equal(status.serverMediatedOnly, true);
});

test("session scaffolding provides cookie/token helpers without persistence", () => {
  const config = getSessionConfig();
  assert.equal(config.anonymous, true);
  assert.equal(config.serverIssued, true);
  const hash = hashSessionToken("token-value");
  assert.equal(hash.length, 64);
  const cookie = buildSessionCookie("token-value", { secure: false, maxAgeSeconds: 60 });
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Path=\//);
  const req = { headers: new Map([[ "cookie", `${config.cookieName}=abc123` ]]) };
  // headers.get in Fetch API style
  req.headers.get = (k) => (k.toLowerCase() === "cookie" ? `${config.cookieName}=abc123` : null);
  assert.equal(getSessionTokenFromRequest(req), "abc123");
});

test("schema-aligned fixtures cover core Phase 2 entities and provenance", async () => {
  assert.equal(fixturePrograms.length, 2);
  assert.equal(fixtureSubjects[0].program_id, fixturePrograms[0].id);
  assert.equal(fixtureSyllabusVersions[0].subject_id, fixtureSubjects[0].id);
  assert.ok(fixtureSyllabusTopics.length >= 1);
  assert.equal(fixtureSession.id, fixtureExamPlan.session_id);
  assert.equal(fixtureExamPlanTopics[0].is_canonical, true);
  assert.equal(fixtureExamPlanTopics[1].is_canonical, false);
  assert.equal(fixturePersonalNote.storage_path.startsWith(`notes/${fixtureSession.id}/`), true);
  assert.equal(fixtureResource.observed_section.program, "BSc IT");
  assert.equal(fixtureTopicSignal.provenance, "deterministic_derived");
  assert.equal(fixtureQuestionTopicMapping.provenance, "ai_estimate");

  // Repository scaffolds must enforce scope/return safe unavailable-not-configured results by default.
  assert.equal((await catalogRepository.listPrograms()).ok, false);
  assert.equal((await schedulingRepository.createExamPlan("", {})).error.code, "INVALID_SCOPE");
  assert.equal((await progressRepository.appendTaskEvent("", "p1", {})).error.code, "INVALID_SCOPE");
  assert.equal((await notesRepository.listNotes("")).error.code, "INVALID_SCOPE");
});
