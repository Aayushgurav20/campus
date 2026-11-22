/**
 * Deterministic topic prioritization (pure, no AI/network/DB access).
 *
 * Priority Score (0..100) =
 *   (PYQ Frequency      × Wp) +
 *   (Marks Distribution × Wm) +
 *   (Syllabus Importance× Ws) +
 *   (Student Weakness   × Ww)
 *
 * Default weights: 0.35 / 0.25 / 0.20 / 0.20 (configurable).
 * Each factor is normalized to 0..100 with availability/confidence/provenance.
 * Missing/unavailable factors are NOT treated as 0; weights are renormalized
 * over available factors (deterministic). If no factors are available, score is
 * neutral (50) with low confidence/reliability.
 */

export const DEFAULT_PRIORITY_WEIGHTS = Object.freeze({
  pyqFrequency: 0.35,
  marksDistribution: 0.25,
  syllabusImportance: 0.2,
  studentWeakness: 0.2,
});

export const DEFAULT_PRIORITY_THRESHOLDS = Object.freeze({
  p1Min: 70, // 70-100 High (P1)
  p2Min: 40, // 40-69  Medium (P2)
  // 0-39 Low (P3)
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toNum(value, fallback = null) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function round4(value) {
  return Math.round((Number(value) || 0) * 10000) / 10000;
}

function normalizeWeights(weights = {}) {
  const w = {
    pyqFrequency: toNum(weights.pyqFrequency, DEFAULT_PRIORITY_WEIGHTS.pyqFrequency),
    marksDistribution: toNum(weights.marksDistribution, DEFAULT_PRIORITY_WEIGHTS.marksDistribution),
    syllabusImportance: toNum(weights.syllabusImportance, DEFAULT_PRIORITY_WEIGHTS.syllabusImportance),
    studentWeakness: toNum(weights.studentWeakness, DEFAULT_PRIORITY_WEIGHTS.studentWeakness),
  };
  for (const k of Object.keys(w)) w[k] = Math.max(0, w[k] || 0);
  const sum = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(w)) w[k] = w[k] / sum;
  return w;
}

function normalizeThresholds(thresholds = {}) {
  const p1Min = clamp(toNum(thresholds.p1Min, DEFAULT_PRIORITY_THRESHOLDS.p1Min), 0, 100);
  let p2Min = clamp(toNum(thresholds.p2Min, DEFAULT_PRIORITY_THRESHOLDS.p2Min), 0, 100);
  if (p2Min > p1Min) p2Min = Math.min(p2Min, p1Min);
  return { p1Min, p2Min };
}

function bandForScore(score, thresholds) {
  if (score >= thresholds.p1Min) return "P1";
  if (score >= thresholds.p2Min) return "P2";
  return "P3";
}

function daysUntil(examDateStr, referenceDateStr) {
  if (!examDateStr || !referenceDateStr) return null;
  const exam = new Date(`${String(examDateStr).slice(0, 10)}T00:00:00Z`);
  const ref = new Date(`${String(referenceDateStr).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(exam.getTime()) || Number.isNaN(ref.getTime())) return null;
  return Math.floor((exam.getTime() - ref.getTime()) / 86400000);
}

function scaleLikelyUnit(value) {
  const n = toNum(value, null);
  if (n == null) return null;
  if (n <= 1) return clamp(n * 100, 0, 100);
  if (n <= 100) return clamp(n, 0, 100);
  return clamp(n, 0, 100);
}

function factorUnavailable(reason, extra = {}) {
  return {
    available: false,
    normalized: null,
    confidence: 0,
    provenance: "unavailable",
    reason,
    ...extra,
  };
}

function buildPyqFrequencyFactor(input = {}, config = {}) {
  const signal = input.signal || input.topicSignal || null;
  const legacyFrequency = toNum(input.verifiedFrequency ?? input.verified_frequency, null);
  if ((!signal || typeof signal !== "object") && legacyFrequency == null) {
    return factorUnavailable("NO_VERIFIED_PYQ_SIGNAL");
  }
  const frequencyCount = toNum(signal?.frequency_count ?? signal?.frequencyCount, legacyFrequency);
  const papersCount = toNum(signal?.papers_count ?? signal?.papersCount, null);
  const coverageConfidence = toNum(signal?.coverage_confidence ?? signal?.coverageConfidence, null);
  const latestExamYear = toNum(signal?.latest_exam_year ?? signal?.latestExamYear, null);
  if (frequencyCount == null && papersCount == null) {
    return factorUnavailable("INSUFFICIENT_PYQ_DATA", {
      coverageConfidence,
      latestExamYear,
      analyzedPapers: papersCount,
    });
  }

  const freq = Math.max(0, frequencyCount ?? papersCount ?? 0);
  const cap = Math.max(1, toNum(config.pyqFrequencyCap, 10)); // deterministic normalization cap
  let normalized = clamp((freq / cap) * 100, 0, 100);

  // Deterministic recency emphasis when latest year is known (bounded).
  const refYear = toNum(config.referenceYear, null);
  let recencyBoost = 0;
  if (refYear != null && latestExamYear != null) {
    const age = Math.max(0, refYear - latestExamYear);
    recencyBoost = age <= 1 ? 5 : age <= 3 ? 3 : age <= 5 ? 1 : 0;
    normalized = clamp(normalized + recencyBoost, 0, 100);
  }

  // Confidence reflects data richness/coverage available now (de-dup/marks richness may be absent).
  let confidence = 0.55;
  if (coverageConfidence != null) confidence = clamp(coverageConfidence, 0, 1);
  else if (papersCount != null && papersCount > 0) confidence = clamp(0.4 + Math.min(papersCount, 10) * 0.03, 0.4, 0.75);
  const reliability = confidence >= 0.7 ? "medium" : "low";

  return {
    available: true,
    normalized: round2(normalized),
    confidence: round4(confidence),
    provenance: "deterministic_verified_signal",
    reliability,
    details: {
      frequencyCount: freq,
      papersCount: papersCount ?? null,
      latestExamYear,
      recencyBoost,
      cap,
      coverageConfidence,
      note: "Normalized from verified topic PYQ signal; marks/semantic-dedup richness may be limited by available analysis data.",
    },
  };
}

function buildMarksDistributionFactor(input = {}, config = {}) {
  // Marks distribution requires actual extracted marks aggregates per topic.
  // Current schema/signals may not provide this; accept explicit deterministic aggregates if supplied.
  const marks = input.marksSignal || input.topicMarks || null;
  if (!marks || typeof marks !== "object") {
    return factorUnavailable("NO_VERIFIED_MARKS_DISTRIBUTION");
  }
  const totalMarks = toNum(marks.totalMarks ?? marks.total_marks ?? marks.marksSum, null);
  const avgMarks = toNum(marks.averageMarks ?? marks.average_marks, null);
  const share = toNum(marks.marksShare ?? marks.marks_share, null); // 0..1 or 0..100
  let normalized = null;
  if (share != null) normalized = scaleLikelyUnit(share);
  else if (totalMarks != null) normalized = clamp((Math.max(0, totalMarks) / Math.max(1, toNum(config.marksTotalCap, 40))) * 100, 0, 100);
  else if (avgMarks != null) normalized = clamp((Math.max(0, avgMarks) / Math.max(1, toNum(config.marksAvgCap, 10))) * 100, 0, 100);
  if (normalized == null) return factorUnavailable("INSUFFICIENT_MARKS_DATA");
  const confidence = clamp(toNum(marks.confidence, 0.6), 0, 1);
  return {
    available: true,
    normalized: round2(normalized),
    confidence: round4(confidence),
    provenance: "deterministic_verified_marks",
    reliability: confidence >= 0.7 ? "medium" : "low",
    details: { totalMarks, avgMarks, share },
  };
}

function buildSyllabusImportanceFactor(input = {}) {
  const insight = input.aiInsight || null;
  const manual = input.manualImportance ?? input.syllabusImportance ?? null;
  if (manual != null) {
    const normalized = scaleLikelyUnit(manual);
    if (normalized != null) {
      return {
        available: true,
        normalized: round2(normalized),
        confidence: 0.8,
        provenance: "manual",
        reliability: "medium",
        details: { source: "manual_importance" },
      };
    }
  }
  if (insight && typeof insight === "object") {
    const imp = insight.importance_recommendation ?? insight.importanceRecommendation ?? insight.importance_score ?? insight.importanceScore ?? null;
    const normalized = scaleLikelyUnit(imp);
    if (normalized != null) {
      const confidence = clamp(toNum(insight.confidence, 0.5), 0, 1);
      return {
        available: true,
        normalized: round2(normalized),
        confidence: round4(confidence),
        provenance: "ai_estimate_labeled",
        reliability: confidence >= 0.7 ? "medium" : "low",
        details: {
          source: "topic_ai_insights",
          analysisRunId: insight.analysis_run_id || insight.analysisRunId || null,
          note: "AI-estimated importance (not a verified fact/prediction).",
        },
      };
    }
  }
  // Legacy/back-compat: some callers pass aiImportance (e.g. 0..2 scale)
  const legacyAi = toNum(input.aiImportance ?? input.ai_importance, null);
  if (legacyAi != null) {
    const normalized = clamp((legacyAi <= 2 ? (legacyAi / 2) * 100 : legacyAi), 0, 100);
    return {
      available: true,
      normalized: round2(normalized),
      confidence: 0.45,
      provenance: "ai_estimate_labeled",
      reliability: "low",
      details: { source: "legacy_aiImportance", note: "Mapped from legacy importance input; treated as estimate." },
    };
  }
  return factorUnavailable("NO_SYLLABUS_IMPORTANCE_DATA");
}

function deriveWeaknessFromProgress(progress = {}) {
  const status = String(progress.topicStatus || progress.status || "").toLowerCase();
  const missedCount = Math.max(0, toNum(progress.missedCount, 0) || 0);
  const completedCount = Math.max(0, toNum(progress.completedCount, 0) || 0);
  const inProgressCount = Math.max(0, toNum(progress.inProgressCount, 0) || 0);
  const total = Math.max(0, toNum(progress.totalTasks, 0) || 0);
  if (status === "needs_revision" || missedCount > 0) {
    return { normalized: 85, confidence: 0.8, provenance: "deterministic_progress", details: { status, missedCount } };
  }
  if (status === "in_progress" || inProgressCount > 0) {
    return { normalized: 55, confidence: 0.6, provenance: "deterministic_progress", details: { status, inProgressCount } };
  }
  if (status === "completed" || (total > 0 && completedCount === total)) {
    return { normalized: 20, confidence: 0.7, provenance: "deterministic_progress", details: { status, completedCount, total } };
  }
  if (status === "not_started" || total > 0) {
    return { normalized: 50, confidence: 0.4, provenance: "deterministic_progress", details: { status, total } };
  }
  return null;
}

function buildStudentWeaknessFactor(input = {}) {
  const explicit = toNum(input.studentWeakness ?? input.student_weakness, null);
  if (explicit != null) {
    return {
      available: true,
      normalized: round2(clamp(explicit, 0, 100)),
      confidence: 0.9,
      provenance: "self_assessment",
      reliability: "high",
      details: { source: "explicit_student_weakness" },
    };
  }
  const derived = deriveWeaknessFromProgress(input.progress || {});
  if (derived) {
    return {
      available: true,
      normalized: round2(clamp(derived.normalized, 0, 100)),
      confidence: round4(derived.confidence),
      provenance: derived.provenance,
      reliability: derived.confidence >= 0.7 ? "medium" : "low",
      details: derived.details || null,
    };
  }
  // Spec: if no performance info exists, use a neutral default (do not assume weak/strong).
  return {
    available: true,
    normalized: 50,
    confidence: 0.2,
    provenance: "default_neutral",
    reliability: "low",
    details: { note: "No student performance/self-assessment data; neutral default applied." },
  };
}

export function computePriority(input = {}) {
  const config = input.config || {};
  const weights = normalizeWeights(config.priorityWeights || config.weights || input.weights);
  const thresholds = normalizeThresholds(config.priorityThresholds || config.thresholds || input.thresholds);
  const referenceDate = input.referenceDate || input.reference_date || null;
  const examDate = input.examDate || input.exam_date || null;
  const referenceYear = referenceDate ? new Date(`${String(referenceDate).slice(0, 10)}T00:00:00Z`).getUTCFullYear() : new Date().getUTCFullYear();

  const factors = {
    pyqFrequency: buildPyqFrequencyFactor(input, { ...config, referenceYear }),
    marksDistribution: buildMarksDistributionFactor(input, config),
    syllabusImportance: buildSyllabusImportanceFactor(input),
    studentWeakness: buildStudentWeaknessFactor(input),
  };

  const entries = Object.entries(factors);
  const availableEntries = entries.filter(([, f]) => f.available && Number.isFinite(f.normalized));
  const totalAvailableWeight = availableEntries.reduce((sum, [k]) => sum + (weights[k] || 0), 0);

  let score = 50;
  let effectiveWeights = { pyqFrequency: 0, marksDistribution: 0, syllabusImportance: 0, studentWeakness: 0 };
  let reliability = "low";
  let insufficientData = false;
  let explanation = "";

  if (totalAvailableWeight > 0) {
    // Renormalize weights over available factors (missing != 0).
    score = 0;
    for (const [k, f] of availableEntries) {
      const ew = (weights[k] || 0) / totalAvailableWeight;
      effectiveWeights[k] = round4(ew);
      score += f.normalized * ew;
    }
    score = clamp(score, 0, 100);
    const unavailableCount = entries.length - availableEntries.length;
    const avgConfidence =
      availableEntries.reduce((sum, [, f]) => sum + (toNum(f.confidence, 0.5) || 0.5), 0) / availableEntries.length;
    insufficientData = unavailableCount >= 2 || avgConfidence < 0.45;
    reliability = insufficientData ? "low" : avgConfidence >= 0.7 ? "medium" : "low";
    explanation = insufficientData
      ? "Priority estimate is less reliable due to limited/insufficient historical or profile data."
      : "Priority computed from available normalized factors (deterministic).";
  } else {
    insufficientData = true;
    reliability = "low";
    explanation = "Priority estimate is less reliable: no factor data available; neutral score applied.";
  }

  const band = bandForScore(score, thresholds);
  const daysToExam = daysUntil(examDate, referenceDate);
  const overallConfidence = round4(
    availableEntries.length
      ? clamp(
          availableEntries.reduce((sum, [, f]) => sum + (toNum(f.confidence, 0.5) || 0.5), 0) / availableEntries.length,
          0,
          1
        )
      : 0.2
  );

  const priority = {
    // Backward-compatible/core fields
    score: round2(score),
    band,
    components: factors,
    // Spec-aligned detailed breakdown
    totalScore: round2(score),
    priorityBand: band,
    weights,
    effectiveWeights,
    thresholds,
    confidence: overallConfidence,
    reliability,
    insufficientData,
    explanation,
    meta: {
      referenceDate: referenceDate ? String(referenceDate).slice(0, 10) : null,
      examDate: examDate ? String(examDate).slice(0, 10) : null,
      daysToExam,
      availableFactorCount: availableEntries.length,
      unavailableFactors: entries.filter(([, f]) => !f.available).map(([k, f]) => ({ key: k, reason: f.reason || "UNAVAILABLE" })),
      disclaimer:
        "Priority is a deterministic preparation estimate from available data; historical importance is not a prediction of future exam questions.",
    },
  };

  // Backward-compatible derived numeric contributors (best-effort, for older consumers)
  priority.contrib = {
    pyqFrequency: round2((factors.pyqFrequency.normalized || 0) * (effectiveWeights.pyqFrequency || 0)),
    marksDistribution: round2((factors.marksDistribution.normalized || 0) * (effectiveWeights.marksDistribution || 0)),
    syllabusImportance: round2((factors.syllabusImportance.normalized || 0) * (effectiveWeights.syllabusImportance || 0)),
    studentWeakness: round2((factors.studentWeakness.normalized || 0) * (effectiveWeights.studentWeakness || 0)),
  };

  return priority;
}

function compareRank(a, b) {
  const sa = Number(a?.priority?.score ?? a?.priorityScore ?? 0);
  const sb = Number(b?.priority?.score ?? b?.priorityScore ?? 0);
  if (sb !== sa) return sb - sa;
  const da = a?.daysToExam ?? Number.POSITIVE_INFINITY;
  const db = b?.daysToExam ?? Number.POSITIVE_INFINITY;
  if (da !== db) return da - db; // earlier exam first
  const ea = a?.estimatedMinutes ?? Number.POSITIVE_INFINITY;
  const eb = b?.estimatedMinutes ?? Number.POSITIVE_INFINITY;
  if (ea !== eb) return ea - eb;
  return String(a?.topicName || "").localeCompare(String(b?.topicName || ""));
}

export function rankPlanTopics(topics = [], context = {}) {
  const ref = context.referenceDate || null;
  const config = context.config || {};
  const scored = (Array.isArray(topics) ? topics : []).map((t) => {
    const examDate = t.examDate || context.examDate || null;
    const topicName = t.topicName || t.name || t.custom_title || t.syllabus_topics?.name || "Topic";
    const estimatedMinutes = t.estimatedMinutes ?? t.estimated_minutes ?? null;
    const difficulty = t.difficulty ?? 3;
    const dependencyIds = t.dependencyTopicIds || t.dependency_topic_ids || [];
    const progress = t.progress || {
      topicStatus: t.topicStatus || t.topic_status || null,
      missedCount: t.missedCount || 0,
      completedCount: t.completedCount || 0,
      inProgressCount: t.inProgressCount || 0,
      totalTasks: t.totalTasks || 0,
    };

    const priority = computePriority({
      signal: t.signal || t.topicSignal || null,
      aiInsight: t.aiInsight || null,
      marksSignal: t.marksSignal || null,
      studentWeakness: t.studentWeakness ?? t.student_weakness ?? null,
      manualImportance: t.manualImportance ?? null,
      // legacy compatibility inputs
      verifiedFrequency: t.verifiedFrequency ?? t.verified_frequency ?? null,
      aiImportance: t.aiImportance ?? t.ai_importance ?? null,
      progress,
      referenceDate: ref,
      examDate,
      config,
    });

    const daysToExam = daysUntil(examDate, ref);
    return {
      ...t,
      topicName,
      estimatedMinutes,
      difficulty,
      dependencyIds,
      examDate,
      daysToExam: daysToExam ?? Number.POSITIVE_INFINITY,
      priority,
      priorityScore: priority.score,
      priorityBand: priority.band,
      priorityExplanation: priority.explanation,
      priorityConfidence: priority.confidence,
    };
  });
  return scored.sort(compareRank);
}

export function selectHighPriorityTopics(rankedTopics = [], options = {}) {
  const list = Array.isArray(rankedTopics) ? rankedTopics : [];
  if (!list.length) return [];

  // Backward-compatible default (readiness H): top 33% by deterministic rank when no explicit selector passed.
  const hasExplicitSelector =
    options.limit != null || options.minScore != null || options.band != null || options.topFraction != null;

  if (!hasExplicitSelector) {
    const limit = Math.max(1, Math.ceil(list.length / 3));
    return list.slice(0, limit);
  }

  const minScore = options.minScore;
  const band = options.band ?? null;
  let filtered = list;
  if (minScore != null) {
    filtered = list.filter((t) => Number(t?.priority?.score ?? t?.priorityScore ?? 0) >= Number(minScore));
  } else if (band) {
    filtered = list.filter((t) => (t?.priority?.band || t?.priorityBand) === band);
  }

  if (options.topFraction != null) {
    const frac = clamp(toNum(options.topFraction, 1 / 3), 0, 1);
    const limit = Math.max(1, Math.ceil(filtered.length * frac));
    return filtered.slice(0, limit);
  }

  const limit = Math.max(0, Number(options.limit ?? filtered.length) || 0);
  return filtered.slice(0, limit);
}

export function summarizePriorityReliability(rankedTopics = []) {
  const topics = Array.isArray(rankedTopics) ? rankedTopics : [];
  const total = topics.length;
  const insufficient = topics.filter((t) => t?.priority?.insufficientData).length;
  const unavailableByFactor = { pyqFrequency: 0, marksDistribution: 0, syllabusImportance: 0, studentWeakness: 0 };
  for (const t of topics) {
    const factors = t?.priority?.components || t?.priority?.factors || {};
    for (const k of Object.keys(unavailableByFactor)) {
      if (!factors?.[k]?.available) unavailableByFactor[k] += 1;
    }
  }
  return {
    totalTopics: total,
    insufficientDataTopics: insufficient,
    insufficientDataRatio: total ? round4(insufficient / total) : 0,
    unavailableByFactor,
    lessReliable: insufficient > 0,
  };
}
