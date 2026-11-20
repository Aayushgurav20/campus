import { getServerEnv } from "../config/env.js";
import { fail, unavailable } from "../contracts/result.js";
import {
  getSupabaseServerAnonClient,
  getSupabaseServiceClient,
  getSupabaseKeyUsagePolicy,
} from "./supabase.js";

/**
 * Supabase/PostgreSQL access scaffolding (Phase 2).
 * Server-side only. No secrets are exposed to the browser.
 * Live access requires env credentials and @supabase/supabase-js.
 */

export function getDbStatus() {
  const env = getServerEnv();
  const hasUrl = Boolean(env.supabase.url);
  const hasServiceKey = Boolean(env.supabase.serviceRoleKey);
  const hasAnonKey = Boolean(env.supabase.anonKey);
  return {
    configured: env.supabase.configured,
    provider: "supabase-postgres",
    implemented: true,
    readyForCredentials: true,
    hasUrl,
    hasServiceKey,
    hasAnonKey,
    keyPolicy: getSupabaseKeyUsagePolicy(),
    note: "Client scaffolding and session-scoped repository interfaces are available; live queries require configured Supabase env and migrations applied.",
  };
}

export async function getDbClient(options = {}) {
  const env = getServerEnv();
  if (!env.supabase.configured) {
    return unavailable("Database client", "SUPABASE_URL is not configured");
  }
  const role = options.role === "service" ? "service" : "anon-server";
  const result =
    role === "service" ? await getSupabaseServiceClient() : await getSupabaseServerAnonClient();
  if (!result.ok) return result;
  return result;
}

// Backward-compatible synchronous guard for callers expecting Phase 1 behavior.
export function assertDbConfigured() {
  const env = getServerEnv();
  if (!env.supabase.configured) {
    return fail("DB_NOT_CONFIGURED", "Database is not configured. Set SUPABASE_URL and server-side keys.");
  }
  return { ok: true };
}

