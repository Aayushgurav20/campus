// Assistant conversation repository (shared service; session/plan-scoped).
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { assertPlanScope } from "../scoping.js";

export const assistantRepository = Object.freeze({
  owner: "assistant_service",
  sessionScoped: true,

  async getOrCreateConversation(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const existing = await db.data
      .from("ai_conversations")
      .select("*")
      .eq("session_id", sessionId)
      .eq("exam_plan_id", examPlanId)
      .maybeSingle();
    const existingRes = fromSupabase(existing, { single: true, allowEmpty: true });
    if (!existingRes.ok) return existingRes;
    if (existingRes.data) return existingRes;
    const created = await db.data
      .from("ai_conversations")
      .insert({ session_id: sessionId, exam_plan_id: examPlanId })
      .select("*")
      .single();
    return fromSupabase(created, { single: true });
  },

  async listMessages(sessionId, examPlanId) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const conv = await this.getOrCreateConversation(sessionId, examPlanId);
    if (!conv.ok) return conv;
    const result = await db.data
      .from("ai_messages")
      .select("*")
      .eq("conversation_id", conv.data.id)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    return fromSupabase(result);
  },

  async appendMessage(sessionId, examPlanId, message = {}) {
    const scope = assertPlanScope(sessionId, examPlanId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const conv = await this.getOrCreateConversation(sessionId, examPlanId);
    if (!conv.ok) return conv;
    const payload = {
      conversation_id: conv.data.id,
      session_id: sessionId,
      role: message.role,
      content: message.content,
      context_snapshot: message.context_snapshot ?? message.contextSnapshot ?? null,
      provenance: message.provenance ?? null,
      provider: message.provider ?? null,
      model: message.model ?? null,
      tokens_in: message.tokens_in ?? message.tokensIn ?? null,
      tokens_out: message.tokens_out ?? message.tokensOut ?? null,
    };
    const result = await db.data.from("ai_messages").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async logAiUsage(entry = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      operation: entry.operation,
      engine_or_service: entry.engine_or_service ?? entry.engineOrService ?? null,
      exam_plan_id: entry.exam_plan_id ?? entry.examPlanId ?? null,
      session_id: entry.session_id ?? entry.sessionId ?? null,
      provider: entry.provider ?? null,
      model: entry.model ?? null,
      tokens_in: entry.tokens_in ?? entry.tokensIn ?? null,
      tokens_out: entry.tokens_out ?? entry.tokensOut ?? null,
      latency_ms: entry.latency_ms ?? entry.latencyMs ?? null,
      status: entry.status ?? null,
      error_code: entry.error_code ?? entry.errorCode ?? null,
      estimated_cost: entry.estimated_cost ?? entry.estimatedCost ?? null,
    };
    const result = await db.data.from("ai_usage_logs").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },
});

export function getAssistantRepositoryStatus() {
  return { owner: "assistant_service", sessionScoped: true, implemented: true, dbReady: true };
}