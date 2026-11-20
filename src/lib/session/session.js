import { createHash, randomUUID } from "node:crypto";
import { getServerEnv } from "../config/env.js";
import { fail } from "../contracts/result.js";
import { sessionRepository } from "../db/repositories/session-repository.js";

/**
 * Session/context scaffolding (Phase 2).
 * Intended behavior: anonymous server-issued session, secure cookie, scoped access.
 * Persistence/issuance wiring depends on Supabase credentials and schema apply.
 */

export function getSessionConfig() {
  const env = getServerEnv();
  return {
    cookieName: env.session.cookieName,
    ttlDays: env.session.ttlDays,
    anonymous: true,
    implemented: false, // persistence/issuance not yet wired
    readyForCredentials: true,
    serverIssued: true,
  };
}

function parseCookieHeader(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function getSessionTokenFromRequest(request) {
  const env = getServerEnv();
  const header = request?.headers?.get?.("cookie") || request?.headers?.cookie || "";
  const cookies = parseCookieHeader(header);
  return cookies[env.session.cookieName] || null;
}

export function hashSessionToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

export function buildSessionCookie(token, options = {}) {
  const env = getServerEnv();
  const maxAge = options.maxAgeSeconds ?? env.session.ttlDays * 24 * 60 * 60;
  const secure = options.secure ?? env.nodeEnv === "production";
  const parts = [
    `${env.session.cookieName}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function createEphemeralSessionRecord() {
  // Shape aligned to sessions table; not persisted without DB wiring.
  const now = new Date();
  const env = getServerEnv();
  const expires = new Date(now.getTime() + env.session.ttlDays * 24 * 60 * 60 * 1000);
  return {
    id: randomUUID(),
    created_at: now.toISOString(),
    last_seen_at: now.toISOString(),
    expires_at: expires.toISOString(),
    status: "active",
  };
}

export async function resolveSession(request) {
  const token = getSessionTokenFromRequest(request);
  if (!token) {
    return fail("NO_SESSION_COOKIE", "No session cookie present.");
  }
  const tokenHash = hashSessionToken(token);
  const repo = await sessionRepository.getSession({ tokenHash });
  if (!repo.ok) {
    return fail("SESSION_RESOLUTION_FAILED", "Session lookup failed.", {
      repository: repo.error?.code || "UNKNOWN",
      message: repo.error?.message,
    });
  }
  if (!repo.data) {
    return fail("SESSION_NOT_FOUND", "Session not found or expired.");
  }
  if (repo.data.status && repo.data.status !== "active") {
    return fail("SESSION_INACTIVE", "Session is not active.");
  }
  if (repo.data.expires_at && new Date(repo.data.expires_at).getTime() < Date.now()) {
    return fail("SESSION_EXPIRED", "Session has expired.");
  }
  // Best-effort touch; ignore failure to avoid breaking reads.
  sessionRepository.touchSession(repo.data.id).catch(() => {});
  return { ok: true, data: repo.data };
}

export async function requireSession(request) {
  const result = await resolveSession(request);
  if (!result.ok) return result;
  return result;
}
