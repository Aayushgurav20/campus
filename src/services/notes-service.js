import { randomUUID } from "node:crypto";
import { fail } from "../lib/contracts/result.js";
import { notesRepository } from "../lib/db/repositories/notes-repository.js";
import { buildPersonalNoteStoragePath, deletePersonalNoteObject, putPersonalNoteObject } from "../lib/storage/notes-storage.js";
import { validatePersonalNoteFile } from "../validation/uploads.js";
import { isNonEmptyString } from "../validation/common.js";

export async function listPersonalNotes(sessionId, filters = {}) {
  return notesRepository.listNotes(sessionId, filters);
}

export async function uploadPersonalNote(sessionId, fileInput = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 })) return fail("INVALID_SESSION", "A valid session is required.");
  const validation = validatePersonalNoteFile({
    name: fileInput.name,
    size: fileInput.size,
    type: fileInput.type || fileInput.mimeType,
  });
  if (!validation.ok) return fail("INVALID_FILE", "Personal note file validation failed.", { errors: validation.errors });

  const noteId = randomUUID();
  const storagePath = buildPersonalNoteStoragePath({
    sessionId,
    noteId,
    filename: validation.normalized.name,
  });

  // Storage upload is server-mediated and session-scoped. Will fail safely if not configured/provisioned.
  const stored = await putPersonalNoteObject({
    sessionId,
    storagePath,
    contentType: validation.normalized.mimeType,
    content: fileInput.content || null,
    sizeBytes: validation.normalized.sizeBytes,
  });
  if (!stored.ok) {
    return fail("NOTE_STORAGE_FAILED", "Could not store personal note object.", {
      storage: stored.error,
      storagePath,
    });
  }
  const storageDisabledMetadataOnly = !!stored.data?.metadataOnly || stored.data?.disabled === true;

  const record = await notesRepository.createNote(sessionId, {
    subject_id: fileInput.subjectId || null,
    original_filename: validation.normalized.name,
    storage_path: storageDisabledMetadataOnly ? null : storagePath,
    mime_type: validation.normalized.mimeType,
    size_bytes: validation.normalized.sizeBytes,
    checksum: fileInput.checksum || null,
  });
  if (!record.ok) {
    // Best-effort cleanup attempt for an object uploaded before metadata persistence failed.
    if (!storageDisabledMetadataOnly) {
      deletePersonalNoteObject({ sessionId, storagePath }).catch(() => {});
    }
    return record;
  }
  if (storageDisabledMetadataOnly) {
    return { ok: true, data: { ...record.data, storage_mode: "metadata_only", storagePath: null } };
  }
  return record;
}

export async function removePersonalNote(sessionId, noteId) {
  if (!isNonEmptyString(noteId, { max: 200 })) return fail("INVALID_INPUT", "A valid note id is required.");
  const existing = await notesRepository.getNote(sessionId, noteId);
  if (!existing.ok) return existing;
  if (!existing.data) return fail("NOT_FOUND", "Personal note not found.");

  const deletedMeta = await notesRepository.softDeleteNote(sessionId, noteId);
  if (!deletedMeta.ok) return deletedMeta;
  // Best-effort storage delete; metadata is source of access control/truth for session scope.
  if (existing.data.storage_path) {
    deletePersonalNoteObject({ sessionId, storagePath: existing.data.storage_path }).catch(() => {});
  }
  return { ok: true, data: deletedMeta.data || existing.data };
}
