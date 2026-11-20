import { getServerEnv } from "../config/env.js";
import { fail, unavailable } from "../contracts/result.js";

/**
 * AI provider adapter boundary (Phase 1 stub).
 * - Server-only.
 * - No provider SDK/framework.
 * - No live calls in Phase 1 foundation.
 * - Personal notes must never be included in prompts/context (enforced by callers/services later).
 */

export async function generateStructured(_request) {
  const env = getServerEnv();
  if (!env.ai.enabled || !env.ai.configured) {
    return unavailable("AI provider", "disabled or not configured");
  }
  // Approval/configuration gate: live provider integration implemented in later phases.
  return fail("AI_NOT_IMPLEMENTED", "AI provider calls are not implemented in Phase 1 foundation.");
}

export function getAiAdapterStatus() {
  const env = getServerEnv();
  return {
    enabled: env.ai.enabled,
    configured: env.ai.configured,
    provider: env.ai.provider || null,
    model: env.ai.model || null,
    serverOnly: true,
    implemented: false,
  };
}
