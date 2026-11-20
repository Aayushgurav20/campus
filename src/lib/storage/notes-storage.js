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
  if (!status.enabled || !status.configured) return unavailable("Personal notes storage", "disabled or not configured");
  const scope = assertSessionScope(input.sessionId);
  if (!scope.ok) return scope;
  if (!isNonEmptyString(input.storagePath, { max: 1024 })) {
    return fail("INVALID_STORAGE_PATH", "A valid session-scoped storage path is required.");
  }
  if (!String(input.storagePath).startsWith(`notes/${input.sessionId}/`)) {
    return fail("INVALID_SCOPE", "Personal note storage path must be session-scoped.");
  }
  const client = await getSupabaseServiceClient();
  if (!client.ok) return client;

  // Provisioned-bucket upload path (DB/storage creds required). Content may be Buffer/Uint8Array/Blob/File.
  const content = input.content;
  if (!content) {
    return fail("STORAGE_NOT_IMPLEMENTED", "Storage upload wiring requires file content and a provisioned private bucket.");
  }
  try {
    const bucket = getServerEnv().storage.notesBucket;
    const { data, error } = await client.data.storage.from(bucket).upload(input.storagePath, content, {
      contentType: input.contentType || input.mimeType || "application/octet-stream",
      upsert: false,
    });
    if (error) return fail(error.name || "STORAGE_ERROR", error.message || "Failed to upload personal note object.", error);
    return { ok: true, data };
  } catch (err) {
    return fail("STORAGE_NOT_IMPLEMENTED", "Personal note upload could not be completed in this environment.", { message: err?.message });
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
  return fail("STORAGE_NOT_IMPLEMENTED", "Personal note retrieval is scaffolded but not yet wired to a provisioned bucket.");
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
  return fail("STORAGE_NOT_IMPLEMENTED", "Personal note deletion is scaffolded but not yet wired to a provisioned bucket.");
}

