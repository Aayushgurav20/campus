// Session/context repository (shared service, session-scoped).
import { fail } from "../../contracts/result.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { assertSessionScope } from "../scoping.js";

export const sessionRepository = Object.freeze({
  owner: "session_service",
  sessionScoped: true,

  async createSession(input = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      ...(input.id ? { id: input.id } : {}),
      token_hash: input.token_hash ?? input.tokenHash ?? null,
      status: input.status || "active",
      expires_at: input.expires_at || input.expiresAt || null,
      last_seen_at: input.last_seen_at || input.lastSeenAt || new Date().toISOString(),
    };
    const result = await db.data.from("sessions").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async getSession(lookup) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    // Accept: sessionId string, { id }, or { tokenHash }.
    let query = db.data.from("sessions").select("*, session_contexts(*)").limit(1);
    if (typeof lookup === "string") {
      query = query.or(`id.eq.${lookup},token_hash.eq.${lookup}`);
    } else if (lookup?.tokenHash || lookup?.token_hash) {
      query = query.eq("token_hash", lookup.tokenHash || lookup.token_hash);
    } else if (lookup?.id) {
      query = query.eq("id", lookup.id);
    } else {
      return fail("INVALID_INPUT", "Session lookup requires an id or token hash.");
    }
    const result = await query.maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async touchSession(sessionId) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("sessions")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", sessionId)
      .select("*")
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async upsertSessionContext(sessionId, context = {}) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      session_id: sessionId,
      program_id: context.program_id ?? context.programId ?? null,
      academic_term_id: context.academic_term_id ?? context.academicTermId ?? null,
      selected_subject_ids: context.selected_subject_ids ?? context.selectedSubjectIds ?? [],
      selected_topic_ids: context.selected_topic_ids ?? context.selectedTopicIds ?? [],
      updated_at: new Date().toISOString(),
    };
    const result = await db.data
      .from("session_contexts")
      .upsert(payload, { onConflict: "session_id" })
      .select("*")
      .single();
    return fromSupabase(result, { single: true });
  },
});

export function getSessionRepositoryStatus() {
  return { owner: "session_service", sessionScoped: true, implemented: true, dbReady: true };
}

