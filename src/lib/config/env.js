/**
 * Server-side environment/config access.
 * Reads process.env; do not expose secrets to client bundles.
 */

function readBool(value, defaultValue = false) {
  if (value == null || value === "") return defaultValue;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

function readInt(value, defaultValue) {
  if (value == null || value === "") return defaultValue;
  const n = Number.parseInt(String(value), 10);
  return Number.isFinite(n) ? n : defaultValue;
}

export function getServerEnv() {
  const isServer = typeof window === "undefined";
  return Object.freeze({
    isServer,
    nodeEnv: process.env.NODE_ENV || "development",
    appBaseUrl: process.env.APP_BASE_URL || "http://localhost:3000",
    session: {
      cookieName: process.env.SESSION_COOKIE_NAME || "campus_session",
      ttlDays: readInt(process.env.SESSION_TTL_DAYS, 30),
    },
    supabase: {
      url: process.env.SUPABASE_URL || "",
      anonKey: process.env.SUPABASE_ANON_KEY || "",
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
      configured: Boolean(process.env.SUPABASE_URL),
    },
    storage: {
      notesBucket: process.env.SUPABASE_STORAGE_BUCKET_NOTES || "personal-notes",
      notesEnabled: readBool(process.env.SUPABASE_STORAGE_NOTES_ENABLED, false),
    },
    ai: {
      enabled: readBool(process.env.AI_ENABLED, false),
      provider: process.env.AI_PROVIDER || "",
      model: process.env.AI_MODEL || "",
      apiKey: process.env.AI_API_KEY || "",
      baseUrl: process.env.AI_BASE_URL || "",
      timeoutMs: readInt(process.env.AI_TIMEOUT_MS, 30000),
      maxRetries: readInt(process.env.AI_MAX_RETRIES, 2),
      maxOutputTokens: readInt(process.env.AI_MAX_OUTPUT_TOKENS, 0) || null,
      configured: Boolean(process.env.AI_ENABLED === "true" && process.env.AI_PROVIDER && process.env.AI_API_KEY),
    },
    jobs: {
      discoveryEnabled: readBool(process.env.DISCOVERY_ENABLED, false),
      discoveryJobToken: process.env.DISCOVERY_JOB_TOKEN || "",
      analysisEnabled: readBool(process.env.ANALYSIS_JOB_ENABLED, false),
      analysisJobToken: process.env.ANALYSIS_JOB_TOKEN || "",
    },
    pdfExtraction: {
      enabled: readBool(process.env.PDF_EXTRACTION_ENABLED, false),
      provider: process.env.PDF_EXTRACTION_PROVIDER || "",
      // Approval gate: PDF text-extraction library/approach not selected/installed in Phase 1.
      approved: false,
    },
  });
}

export function getPublicConfig() {
  // Safe subset only; never include secrets.
  const env = getServerEnv();
  return Object.freeze({
    nodeEnv: env.nodeEnv,
    features: {
      aiEnabled: env.ai.enabled && env.ai.configured,
      notesEnabled: env.storage.notesEnabled && env.supabase.configured,
      discoveryEnabled: env.jobs.discoveryEnabled,
      analysisJobsEnabled: env.jobs.analysisEnabled,
      pdfExtractionEnabled: env.pdfExtraction.enabled && env.pdfExtraction.approved,
    },
  });
}
