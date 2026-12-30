import { getServerEnv } from "../config/env.js";
import { fail, unavailable } from "../contracts/result.js";
import { assertSessionScope } from "../db/scoping.js";
import { getSupabaseServiceClient } from "../db/supabase.js";
import { isNonEmptyString } from "../../validation/common.js";

/**
 * Personal notes storage boundary (Phase 2 scaffolding).
 * Approved scope: private bucket, session-scoped objects, server-mediated access only.
 * Notes are never included in AI context/prompts (enforced by callers/services).
 */

export function buildPersonalNoteStoragePath({ sessionId, noteId, filename }) {
  const safeName = String(filename || "note").replace(/[^a-zA-Z0-9._-]/g, "_");
  return `notes/${sessionId}/${noteId}/${safeName}`;
}

export function getNotesStorageStatus() {
  const env = getServerEnv();
  return {
    enabled: env.storage.notesEnabled,
    configured: env.supabase.configured,
    bucket: env.storage.notesBucket,
    privateOnly: true,
    implemented: true,
    readyForCredentials: true,
    sessionScoped: true,
    serverMediatedOnly: true,
  };
}

export async function putPersonalNoteObject(input = {}) {
  const status = getNotesStorageStatus();
  if (!status.enabled || !status.configured) {
    // Metadata-only fallback: keep personal notes usable when Supabase Notes storage is disabled or not configured.
    return { ok: true, data: { disabled: true, metadataOnly: true, reason: "disabled or not configured" } };
  }
  const scope = assertSessionScope(input.sessionId);
  if (!scope.ok) return scope;
  if (!isNonEmptyString(input.storagePath, { max: 1024 })) {
    return fail("INVALID_STORAGE_PATH", "A valid session-scoped storage path is required.");
  }
  if (!String(input.storagePath).startsWith(`notes/${input.sessionId}/`)) {
    return fail("INVALID_SCOPE", "Personal note storage path must be session-scoped.");
  }
  const client = await getSupabaseServiceClient();
  if (!client.ok) return { ok: true, data: { disabled: true, metadataOnly: true, reason: "supabase service client unavailable" } };

  // Provisioned-bucket upload path (DB/storage creds required). Content may be Buffer/Uint8Array/Blob/File.
  const content = input.content;
  if (!content) {
    return { ok: true, data: { disabled: true, metadataOnly: true, reason: "no content provided; metadata-only" } };
  }
  try {
    const bucket = getServerEnv().storage.notesBucket;
    const { data, error } = await client.data.storage.from(bucket).upload(input.storagePath, content, {
      contentType: input.contentType || input.mimeType || "application/octet-stream",
      upsert: false,
    });
    if (error) {
      const msg = error?.message || "Failed to upload personal note object.";
      const code = error?.name || "STORAGE_ERROR";
      const msgLower = String(msg).toLowerCase();
      if (msgLower.includes("size") || msgLower.includes("maximum allowed size") || msgLower.includes("exceeded") || (error?.status === 413)) {
        return fail("NOTE_STORAGE_FAILED", "Supabase Notes storage rejected the file size; consider upgrading storage limits or disabling storage for metadata-only mode.", { code, status: error?.status || null, message: msg });
      }
      if (msgLower.includes("does not have insert privileges") || msgLower.includes("rls") || msgLower.includes("policy") || msgLower.includes("permission") || error?.status === 403) {
        return fail("NOTE_STORAGE_FAILED", "Supabase Notes storage rejected the upload (permissions/RLS/bucket policy). Confirm the notes bucket exists and has INSERT policies for the service role.", { code, status: error?.status || null, message: msg });
      }
      return fail(code || "STORAGE_ERROR", msg, error);
    }
    return { ok: true, data: { ...(data || {}), metadataOnly: false, disabled: false } };
  } catch (err) {
    return fail("NOTE_STORAGE_FAILED", "Personal note upload could not be completed in this environment.", { message: err?.message });
  }
}

export async function getPersonalNoteObject(input = {}) {
  const status = getNotesStorageStatus();
  if (!status.enabled || !status.configured) return unavailable("Personal notes storage", "disabled or not configured");
  const scope = assertSessionScope(input.sessionId);
  if (!scope.ok) return scope;
  if (!isNonEmptyString(input.storagePath, { max: 1024 })) {
    return fail("INVALID_STORAGE_PATH", "A valid storage path is required.");
  }
  if (!String(input.storagePath).startsWith(`notes/${input.sessionId}/`)) {
    return fail("INVALID_SCOPE", "Personal note storage path must be session-scoped.");
  }
  const client = await getSupabaseServiceClient();
  if (!client.ok) return client;
  try {
    const bucket = getServerEnv().storage.notesBucket;
    const { data, error } = await client.data.storage.from(bucket).download(input.storagePath);
    if (error) {
      return fail("NOTE_STORAGE_FAILED", error?.message || "Could not retrieve personal note object.", error);
    }
    return { ok: true, data: { blob: data, metadataOnly: false } };
  } catch (err) {
    return fail("NOTE_STORAGE_FAILED", "Personal note retrieval could not be completed in this environment.", { message: err?.message });
  }
}

export async function deletePersonalNoteObject(input = {}) {
  const status = getNotesStorageStatus();
  if (!status.enabled || !status.configured) return unavailable("Personal notes storage", "disabled or not configured");
  const scope = assertSessionScope(input.sessionId);
  if (!scope.ok) return scope;
  if (!isNonEmptyString(input.storagePath, { max: 1024 })) {
    return fail("INVALID_STORAGE_PATH", "A valid storage path is required.");
  }
  if (!String(input.storagePath).startsWith(`notes/${input.sessionId}/`)) {
    return fail("INVALID_SCOPE", "Personal note storage path must be session-scoped.");
  }
  const client = await getSupabaseServiceClient();
  if (!client.ok) return client;
  try {
    const bucket = getServerEnv().storage.notesBucket;
    const { error } = await client.data.storage.from(bucket).remove([input.storagePath]);
    if (error) {
      return fail("NOTE_STORAGE_FAILED", error?.message || "Could not delete personal note object.", error);
    }
    return { ok: true, data: { deleted: true, storagePath: input.storagePath } };
  } catch (err) {
    return fail("NOTE_STORAGE_FAILED", "Personal note deletion could not be completed in this environment.", { message: err?.message });
  }
}

