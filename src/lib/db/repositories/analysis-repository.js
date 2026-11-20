// AI Analysis Engine repository (protected job writes; provenance/caching aware).
import { ENGINE_NAMES } from "../../config/constants.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";

export const analysisRepository = Object.freeze({
  owner: ENGINE_NAMES.AI_ANALYSIS,
  sessionScoped: false,

  async createRun(run = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      scope_type: run.scope_type ?? run.scopeType,
      scope_ids: run.scope_ids ?? run.scopeIds ?? null,
      content_hash: run.content_hash ?? run.contentHash ?? null,
      prompt_version: run.prompt_version ?? run.promptVersion ?? null,
      provider: run.provider ?? null,
      model: run.model ?? null,
      status: run.status || "pending",
      started_at: run.started_at ?? run.startedAt ?? new Date().toISOString(),
    };
    const result = await db.data.from("analysis_runs").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async updateRun(runId, patch = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data.from("analysis_runs").update(patch).eq("id", runId).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async findReusableRun(cacheKey = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let query = db.data
      .from("analysis_runs")
      .select("*")
      .eq("status", "completed");
    if (cacheKey.scope_type || cacheKey.scopeType) query = query.eq("scope_type", cacheKey.scope_type ?? cacheKey.scopeType);
    if (cacheKey.content_hash || cacheKey.contentHash) query = query.eq("content_hash", cacheKey.content_hash ?? cacheKey.contentHash);
    if (cacheKey.prompt_version || cacheKey.promptVersion) query = query.eq("prompt_version", cacheKey.prompt_version ?? cacheKey.promptVersion);
    if (cacheKey.model) query = query.eq("model", cacheKey.model);
    const result = await query.order("completed_at", { ascending: false }).limit(1).maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async saveResourceClassification(classification = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      resource_id: classification.resource_id ?? classification.resourceId,
      run_id: classification.run_id ?? classification.runId ?? null,
      observed: classification.observed ?? null,
      proposed: classification.proposed ?? null,
      confidence: classification.confidence ?? null,
      provenance: classification.provenance || "ai_estimate",
      model: classification.model ?? null,
      prompt_version: classification.prompt_version ?? classification.promptVersion ?? null,
      threshold_applied: classification.threshold_applied ?? classification.thresholdApplied ?? null,
      status: classification.status || "proposed",
      reason: classification.reason ?? null,
      previous_values: classification.previous_values ?? classification.previousValues ?? null,
    };
    const result = await db.data.from("resource_classifications").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async savePyqQuestion(question = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      pyq_paper_id: question.pyq_paper_id ?? question.pyqPaperId,
      analysis_run_id: question.analysis_run_id ?? question.analysisRunId ?? null,
      question_number: question.question_number ?? question.questionNumber ?? null,
      question_text: question.question_text ?? question.questionText,
      page_ref: question.page_ref ?? question.pageRef ?? null,
      marks: question.marks ?? null,
      extraction_confidence: question.extraction_confidence ?? question.extractionConfidence ?? null,
      provenance: question.provenance || "source_backed",
      review_status: question.review_status ?? question.reviewStatus ?? null,
    };
    const result = await db.data.from("pyq_questions").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async upsertTopicSignal(signal = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      syllabus_topic_id: signal.syllabus_topic_id ?? signal.syllabusTopicId,
      subject_id: signal.subject_id ?? signal.subjectId,
      frequency_count: signal.frequency_count ?? signal.frequencyCount ?? 0,
      papers_count: signal.papers_count ?? signal.papersCount ?? 0,
      window_label: signal.window_label ?? signal.windowLabel ?? "rolling_10y",
      latest_exam_year: signal.latest_exam_year ?? signal.latestExamYear ?? null,
      computed_at: new Date().toISOString(),
      provenance: signal.provenance || "deterministic_derived",
    };
    const result = await db.data
      .from("topic_pyq_signals")
      .upsert(payload, { onConflict: "syllabus_topic_id,window_label" })
      .select("*")
      .single();
    return fromSupabase(result, { single: true });
  },

  async getTopicPyqSignal(topicId, { windowLabel = "rolling_10y" } = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    if (!topicId) return { ok: true, data: null };
    let query = db.data.from("topic_pyq_signals").select("*").eq("syllabus_topic_id", topicId);
    if (windowLabel) query = query.eq("window_label", windowLabel);
    const result = await query.order("computed_at", { ascending: false }).limit(1).maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async getLatestTopicAiInsight(topicId) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    if (!topicId) return { ok: true, data: null };
    const result = await db.data
      .from("topic_ai_insights")
      .select("*")
      .eq("syllabus_topic_id", topicId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },
});

export function getAnalysisRepositoryStatus() {
  return {
    owner: ENGINE_NAMES.AI_ANALYSIS,
    protectedJobOnly: true,
    provenanceRequired: true,
    cacheAware: true,
    implemented: true,
    dbReady: true,
  };
}

