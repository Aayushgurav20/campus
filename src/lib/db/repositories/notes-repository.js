// Personal notes metadata repository (shared service; session-scoped, AI-excluded).
import { fail } from "../../contracts/result.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { assertSessionScope } from "../scoping.js";

export const notesRepository = Object.freeze({
  owner: "notes_service",
  sessionScoped: true,
  aiExcluded: true,

  async createNote(sessionId, note = {}) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const storagePath = note.storage_path ?? null;
    if (storagePath !== null && (typeof storagePath !== "string" || !storagePath.startsWith(`notes/${sessionId}/`))) {
      return fail("INVALID_SCOPE", "Note storage_path must be session-scoped.");
    }
    const payload = {
      session_id: sessionId,
      subject_id: note.subject_id ?? note.subjectId ?? null,
      original_filename: note.original_filename ?? note.originalFilename,
      storage_path: storagePath,
      mime_type: note.mime_type ?? note.mimeType,
      size_bytes: note.size_bytes ?? note.sizeBytes,
      checksum: note.checksum ?? null,
    };
    const result = await db.data.from("personal_notes").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async listNotes(sessionId, filters = {}) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let query = db.data
      .from("personal_notes")
      .select("id, session_id, subject_id, original_filename, storage_path, mime_type, size_bytes, checksum, uploaded_at, deleted_at")
      .eq("session_id", sessionId)
      .is("deleted_at", null)
      .order("uploaded_at", { ascending: false });
    if (filters.subjectId) query = query.eq("subject_id", filters.subjectId);
    const result = await query;
    return fromSupabase(result);
  },

  async getNote(sessionId, noteId) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("personal_notes")
      .select("*")
      .eq("session_id", sessionId)
      .eq("id", noteId)
      .is("deleted_at", null)
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async softDeleteNote(sessionId, noteId) {
    const scope = assertSessionScope(sessionId);
    if (!scope.ok) return scope;
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("personal_notes")
      .update({ deleted_at: new Date().toISOString() })
      .eq("session_id", sessionId)
      .eq("id", noteId)
      .is("deleted_at", null)
      .select("*")
      .maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },
});

export function getNotesRepositoryStatus() {
  return { owner: "notes_service", sessionScoped: true, aiExcluded: true, implemented: true, dbReady: true };
}
