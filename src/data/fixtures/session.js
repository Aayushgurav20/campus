// Schema-aligned session/plan/resource fixtures for Phase 2 logic/tests.

import { fixturePrograms, fixtureAcademicTerms, fixtureSubjects } from "./catalog.js";
import { fixtureSyllabusVersions, fixtureSyllabusTopics } from "./syllabus.js";

export const fixtureSession = Object.freeze({
  id: "88888888-8888-4888-8888-888888888881",
  token_hash: null,
  created_at: "2026-11-20T09:00:00.000Z",
  last_seen_at: "2026-11-20T09:30:00.000Z",
  expires_at: "2026-12-20T09:00:00.000Z",
  status: "active",
});

export const fixtureSessionContext = Object.freeze({
  id: "99999999-9999-4999-8999-999999999991",
  session_id: fixtureSession.id,
  program_id: fixturePrograms[0].id,
  academic_term_id: fixtureAcademicTerms[0].id,
  selected_subject_ids: [fixtureSubjects[0].id],
  selected_topic_ids: [fixtureSyllabusTopics[0].id, fixtureSyllabusTopics[1].id],
  updated_at: "2026-11-20T09:30:00.000Z",
});

export const fixtureExamPlan = Object.freeze({
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  session_id: fixtureSession.id,
  name: "Sample AI Plan",
  daily_study_hours: 2,
  start_date: "2026-11-20",
  revision_ratio: 0.2,
  syllabus_version_refs: [{ subject_id: fixtureSubjects[0].id, syllabus_version_id: fixtureSyllabusVersions[0].id }],
});

export const fixtureExamPlanSubject = Object.freeze({
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  exam_plan_id: fixtureExamPlan.id,
  session_id: fixtureSession.id,
  subject_id: fixtureSubjects[0].id,
  syllabus_version_id: fixtureSyllabusVersions[0].id,
  exam_date: "2026-12-10",
});

export const fixtureExamPlanTopics = Object.freeze([
  Object.freeze({
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    exam_plan_id: fixtureExamPlan.id,
    session_id: fixtureSession.id,
    exam_plan_subject_id: fixtureExamPlanSubject.id,
    syllabus_topic_id: fixtureSyllabusTopics[0].id,
    is_canonical: true,
    custom_title: null,
    estimated_minutes: 90,
    revision_required: false,
    provenance: "manual",
  }),
  Object.freeze({
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
    exam_plan_id: fixtureExamPlan.id,
    session_id: fixtureSession.id,
    exam_plan_subject_id: fixtureExamPlanSubject.id,
    syllabus_topic_id: null,
    is_canonical: false,
    custom_title: "Custom revision checklist",
    estimated_minutes: 30,
    revision_required: true,
    provenance: "manual",
  }),
]);
