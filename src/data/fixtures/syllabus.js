// Schema-aligned syllabus fixtures (canonical master sample). Replace with curated official data.

import { fixtureSubjects } from "./catalog.js";

export const fixtureSyllabusVersions = Object.freeze([
  Object.freeze({
    id: "55555555-5555-4555-8555-555555555551",
    subject_id: fixtureSubjects[0].id,
    version_label: "2024-25",
    source_ref: "MU syllabus (fixture placeholder)",
    effective_date: "2024-06-01",
    status: "active",
    is_current: true,
  }),
]);

export const fixtureSyllabusUnits = Object.freeze([
  Object.freeze({
    id: "66666666-6666-4666-8666-666666666661",
    syllabus_version_id: fixtureSyllabusVersions[0].id,
    unit_no: 1,
    title: "Introduction to AI",
  }),
  Object.freeze({
    id: "66666666-6666-4666-8666-666666666662",
    syllabus_version_id: fixtureSyllabusVersions[0].id,
    unit_no: 2,
    title: "Intelligent Agents",
  }),
]);

export const fixtureSyllabusTopics = Object.freeze([
  Object.freeze({
    id: "77777777-7777-4777-8777-777777777771",
    syllabus_unit_id: fixtureSyllabusUnits[0].id,
    syllabus_version_id: fixtureSyllabusVersions[0].id,
    subject_id: fixtureSubjects[0].id,
    code: "AI-U1-T1",
    name: "History of Artificial Intelligence",
    normalized_name: "history of artificial intelligence",
    sequence_no: 1,
  }),
  Object.freeze({
    id: "77777777-7777-4777-8777-777777777772",
    syllabus_unit_id: fixtureSyllabusUnits[0].id,
    syllabus_version_id: fixtureSyllabusVersions[0].id,
    subject_id: fixtureSubjects[0].id,
    code: "AI-U1-T2",
    name: "Applications of AI",
    normalized_name: "applications of ai",
    sequence_no: 2,
  }),
  Object.freeze({
    id: "77777777-7777-4777-8777-777777777773",
    syllabus_unit_id: fixtureSyllabusUnits[1].id,
    syllabus_version_id: fixtureSyllabusVersions[0].id,
    subject_id: fixtureSubjects[0].id,
    code: "AI-U2-T1",
    name: "Types of Agents",
    normalized_name: "types of agents",
    sequence_no: 1,
  }),
]);
