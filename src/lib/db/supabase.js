// Supabase client scaffolding (Phase 2). Server-side only.
// Safe when unconfigured: does not throw at import time and never exposes secrets.
// Uses lazy dynamic import so the codebase remains runnable before @supabase/supabase-js is installed.

import { getServerEnv } from "../config/env.js";
import { fail, unavailable } from "../contracts/result.js";

let _serviceClientPromise = null;
let _anonServerClientPromise = null;

async function loadSupabaseModule() {
  try {
    const mod = await import("@supabase/supabase-js");
    return { ok: true, mod };
  } catch (err) {
    return fail(
      "SUPABASE_CLIENT_UNAVAILABLE",
      "@supabase/supabase-js is not installed or could not be loaded.",
      { message: err?.message }
    );
  }
}

export async function getSupabaseServiceClient() {
  const env = getServerEnv();
  if (!env.isServer) return unavailable("Supabase service client", "server-side only");
  if (!env.supabase.url || !env.supabase.serviceRoleKey) {
    return unavailable("Supabase service client", "SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured");
  }
  if (!_serviceClientPromise) {
    _serviceClientPromise = (async () => {
      const loaded = await loadSupabaseModule();
      if (!loaded.ok) return loaded;
      const { createClient } = loaded.mod;
      const client = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      return { ok: true, data: client, meta: { role: "service", serverOnly: true } };
    })();
  }
  return _serviceClientPromise;
}

export async function getSupabaseServerAnonClient() {
  const env = getServerEnv();
  if (!env.isServer) return unavailable("Supabase anon client", "server-side only");
  if (!env.supabase.url || !env.supabase.anonKey) {
    return unavailable("Supabase anon client", "SUPABASE_URL or SUPABASE_ANON_KEY not configured");
  }
  if (!_anonServerClientPromise) {
    _anonServerClientPromise = (async () => {
      const loaded = await loadSupabaseModule();
      if (!loaded.ok) return loaded;
      const { createClient } = loaded.mod;
      const client = createClient(env.supabase.url, env.supabase.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      return { ok: true, data: client, meta: { role: "anon-server", serverOnly: true } };
    })();
  }
  return _anonServerClientPromise;
}

export function getSupabaseKeyUsagePolicy() {
  return Object.freeze({
    serviceRoleKey: "server-only; protected jobs/admin/data-access paths as approved; never expose to client",
    anonKey: "server-side by default in this phase; browser use only with RLS and approved policies later",
    sessionScoping: "mandatory in application repositories/queries for session-owned data",
  });
}

export function resetSupabaseClientCacheForTests() {
  _serviceClientPromise = null;
  _anonServerClientPromise = null;
}
