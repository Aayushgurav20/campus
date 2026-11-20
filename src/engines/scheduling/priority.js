/**
 * Deterministic topic prioritisation (SB-7..SB-10).
 * Pure functions only: no AI/network/DB access.
 */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function daysUntil(examDateStr, referenceDateStr) {
  if (!examDateStr || !referenceDateStr) return Number.POSITIVE_INFINITY;
  const exam = new Date(`${examDateStr}T00:00:00Z`);
  const ref = new Date(`${referenceDateStr}T00:00:00Z`);
  if (Number.isNaN(exam.getTime()) || Number.isNaN(ref.getTime())) return Number.POSITIVE_INFINITY;
  const diffMs = exam.getTime() - ref.getTime();
  return Math.floor(diffMs / 86400000);
}

export function computePriority(input = {}) {
  const {
    verifiedFrequency = 0,
    aiImportance = 0, // bounded 0..2 by default
    daysUntilExam = Number.POSITIVE_INFINITY,
    urgencyWeight = 1.0,
    revisionBoost = 0, // deterministic additive boost when applicable (explainable)
    estimatedMinutes = null,
    examDate = null,
    topicName = "",
  } = input;

  const boundedAi = clamp(Number(aiImportance) || 0, 0, 2);
  const vf = Math.max(0, Number(verifiedFrequency) || 0);
  const importanceScore = vf + boundedAi;
  const urgencyDivisor = Math.max(1, Number.isFinite(daysUntilExam) ? daysUntilExam : 1);
  const urgencyMultiplier = 1 + (Number(urgencyWeight) || 1.0) / urgencyDivisor;
  const basePriority = importanceScore * urgencyMultiplier;
  const priorityScore = basePriority + (Number(revisionBoost) || 0);

  return {
    priorityScore,
    components: {
      verifiedFrequency: vf,
      boundedAiImportance: boundedAi,
      importanceScore,
      urgencyWeight: Number(urgencyWeight) || 1.0,
      daysUntilExam: Number.isFinite(daysUntilExam) ? daysUntilExam : null,
      urgencyMultiplier,
      revisionBoost: Number(revisionBoost) || 0,
    },
    tieBreakers: {
      examDate: examDate || null,
      verifiedFrequency: vf,
      estimatedMinutes: Number.isFinite(Number(estimatedMinutes)) ? Number(estimatedMinutes) : null,
      topicName: String(topicName || ""),
    },
  };
}

export function rankPlanTopics(topics = [], { referenceDate, urgencyWeight = 1.0 } = {}) {
  const enriched = (topics || []).map((topic) => {
    const dueDays = daysUntil(topic.examDate || topic.exam_date, referenceDate);
    // Deterministic revision boost: pending required revision gets a small boost, stronger as exam nears.
    const revisionRequired = Boolean(topic.revisionRequired ?? topic.revision_required);
    const revisionDone = Boolean(topic.revisionCompleted ?? topic.revision_completed);
    const revisionBoost = revisionRequired && !revisionDone ? (dueDays <= 3 ? 1.5 : dueDays <= 7 ? 0.75 : 0.25) : 0;
    const priority = computePriority({
      verifiedFrequency: topic.verifiedFrequency ?? topic.verified_frequency ?? 0,
      aiImportance: topic.aiImportance ?? topic.ai_importance_recommendation ?? 0,
      daysUntilExam: dueDays,
      urgencyWeight,
      revisionBoost,
      estimatedMinutes: topic.estimatedMinutes ?? topic.estimated_minutes,
      examDate: topic.examDate || topic.exam_date,
      topicName: topic.topicName || topic.name || topic.custom_title || "",
    });
    return { ...topic, priority };
  });

  enriched.sort((a, b) => {
    if (b.priority.priorityScore !== a.priority.priorityScore) {
      return b.priority.priorityScore - a.priority.priorityScore;
    }
    // Tie-breakers: earlier exam date, higher verified frequency, lower estimated minutes, then topic name
    const ad = a.priority.tieBreakers.examDate || "9999-12-31";
    const bd = b.priority.tieBreakers.examDate || "9999-12-31";
    if (ad !== bd) return ad < bd ? -1 : 1;
    if (b.priority.tieBreakers.verifiedFrequency !== a.priority.tieBreakers.verifiedFrequency) {
      return b.priority.tieBreakers.verifiedFrequency - a.priority.tieBreakers.verifiedFrequency;
    }
    const am = a.priority.tieBreakers.estimatedMinutes;
    const bm = b.priority.tieBreakers.estimatedMinutes;
    if (am != null && bm != null && am !== bm) return am - bm;
    if (am != null && bm == null) return -1;
    if (am == null && bm != null) return 1;
    const an = a.priority.tieBreakers.topicName.toLowerCase();
    const bn = b.priority.tieBreakers.topicName.toLowerCase();
    if (an < bn) return -1;
    if (an > bn) return 1;
    return 0;
  });

  return enriched;
}

export function selectHighPriorityTopics(rankedTopics = []) {
  const list = Array.isArray(rankedTopics) ? rankedTopics : [];
  if (list.length === 0) return [];
  const count = Math.max(1, Math.ceil(list.length / 3)); // top 33%, at least one
  return list.slice(0, count);
}
