import { randomBytes } from "node:crypto";
import { fail, ok } from "../lib/contracts/result.js";
import { getDbStatus } from "../lib/db/client.js";
import { sessionRepository } from "../lib/db/repositories/session-repository.js";
import {
  buildSessionCookie,
  createEphemeralSessionRecord,
  getSessionConfig,
  getSessionTokenFromRequest,
  hashSessionToken,
  resolveSession,
} from "../lib/session/session.js";

function generateSessionToken() {
  return randomBytes(32).toString("hex");
}

export async function ensureSession(request, options = {}) {
  const existing = await resolveSession(request);
  if (existing.ok) return { ...existing, issued: false };

  // Only "no cookie / not found / expired" cases should trigger issuance.
  const recoverable = ["NO_SESSION_COOKIE", "SESSION_NOT_FOUND", "SESSION_EXPIRED", "SESSION_INACTIVE"];
  if (!recoverable.includes(existing.error?.code)) {
    return existing;
  }

  const dbStatus = getDbStatus();
  if (!dbStatus.configured) {
    return fail("SESSION_NOT_READY", "Session persistence is not configured (Supabase credentials/migrations required).", {
      config: getSessionConfig(),
      db: { configured: dbStatus.configured, readyForCredentials: dbStatus.readyForCredentials },
    });
  }

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const base = createEphemeralSessionRecord();
  const created = await sessionRepository.createSession({
    id: base.id,
    tokenHash,
    expires_at: base.expires_at,
    status: "active",
  });
  if (!created.ok) {
    return fail("SESSION_ISSUE_FAILED", "Failed to create session.", { repository: created.error });
  }

  // Best-effort context row; not required for session validity.
  sessionRepository.upsertSessionContext(created.data.id, {}).catch(() => {});

  return {
    ok: true,
    data: created.data,
    issued: true,
    setCookie: buildSessionCookie(token, options.cookie),
  };
}

export async function getSessionContext(sessionId) {
  // Context is included in session lookup; provide explicit accessor for future expansion.
  const res = await sessionRepository.getSession({ id: sessionId });
  if (!res.ok) return res;
  if (!res.data) return fail("SESSION_NOT_FOUND", "Session not found.");
  return ok(res.data.session_contexts || res.data.sessionContexts || null);
}
