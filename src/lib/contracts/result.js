/**
 * Standard result/error shapes for services and engines.
 */

export function ok(data, meta = undefined) {
  return { ok: true, data, ...(meta ? { meta } : {}) };
}

export function fail(code, message, details = undefined) {
  return {
    ok: false,
    error: {
      code: code || "ERROR",
      message: message || "Operation failed",
      ...(details !== undefined ? { details } : {}),
    },
  };
}

export function notImplemented(name) {
  return fail("NOT_IMPLEMENTED", `${name} is not implemented in Phase 1 foundation.`);
}

export function unavailable(name, reason = "Not configured or not available.") {
  return fail("UNAVAILABLE", `${name} unavailable: ${reason}`);
}
