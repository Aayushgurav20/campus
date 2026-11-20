// Session/plan scoping guards for server-side data access (Phase 2 scaffolding).
// Enforce scoping in every repository/query path; do not rely on UI-only checks.

import { fail } from "../contracts/result.js";
import { isNonEmptyString } from "../../validation/common.js";

export function assertSessionScope(sessionId) {
  if (!isNonEmptyString(sessionId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid session scope is required.");
  }
  return { ok: true, sessionId: String(sessionId) };
}

export function assertPlanScope(sessionId, examPlanId) {
  const session = assertSessionScope(sessionId);
  if (!session.ok) return session;
  if (!isNonEmptyString(examPlanId, { max: 200 })) {
    return fail("INVALID_SCOPE", "A valid exam plan scope is required.");
  }
  return { ok: true, sessionId: String(sessionId), examPlanId: String(examPlanId) };
}

export function scopeFilters(scope) {
  // Canonical filter shape for repositories (to translate into Supabase/query filters).
  if (!scope || !scope.sessionId) return {};
  const filters = { session_id: scope.sessionId };
  if (scope.examPlanId) filters.exam_plan_id = scope.examPlanId;
  return filters;
}

export function redactSensitiveScope(input) {
  if (!input || typeof input !== "object") return input;
  const { token, tokenHash, cookie, serviceRoleKey, apiKey, ...rest } = input;
  return rest;
}
