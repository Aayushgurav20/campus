// Schema-aligned PYQ analysis fixtures (provenance-bearing).

import { fixtureSubjects } from "./catalog.js";
import { fixtureSyllabusTopics } from "./syllabus.js";
import { fixtureResource } from "./resources.js";

export const fixturePyqPaper = Object.freeze({
  id: "13131313-1313-4313-8313-131313131313",
  resource_id: fixtureResource.id,
  subject_id: fixtureSubjects[0].id,
  paper_year: 2024,
  exam_session: "Dec",
  file_hash: "sha256:fixture-paper-2024",
  text_status: "readable",
  analysis_status: "analysed",
  analysis_version: "pyq-v0",
});

export const fixturePyqQuestion = Object.freeze({
  id: "14141414-1414-4414-8414-141414141414",
  pyq_paper_id: fixturePyqPaper.id,
  analysis_run_id: null,
  question_number: "Q1(a)",
  question_text: "Explain the history of Artificial Intelligence.",
  page_ref: "p1",
  marks: 5,
  extraction_confidence: 0.98,
  provenance: "source_backed",
  review_status: "accepted",
});

export const fixtureQuestionTopicMapping = Object.freeze({
  id: "15151515-1515-4515-8515-151515151515",
  question_id: fixturePyqQuestion.id,
  syllabus_topic_id: fixtureSyllabusTopics[0].id,
  mapping_label: "History of Artificial Intelligence",
  confidence: 0.91,
  provenance: "ai_estimate",
  accepted_status: "pending",
});

export const fixtureTopicSignal = Object.freeze({
  id: "16161616-1616-4616-8616-161616161616",
  syllabus_topic_id: fixtureSyllabusTopics[0].id,
  subject_id: fixtureSubjects[0].id,
  frequency_count: 4,
  papers_count: 4,
  window_label: "rolling_10y",
  latest_exam_year: 2024,
  provenance: "deterministic_derived",
});

export const fixtureTopicAiInsight = Object.freeze({
  id: "17171717-1717-4717-8717-171717171717",
  syllabus_topic_id: fixtureSyllabusTopics[0].id,
  difficulty_estimate: 0.4,
  estimated_minutes: 60,
  importance_recommendation: 0.7,
  confidence: 0.6,
  provider: "fixture-provider",
  model: "fixture-model",
  prompt_version: "insight-v0",
  provenance: "ai_estimate",
});
