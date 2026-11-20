import { SUPPORTED_PROGRAMS, SEMESTERS } from "../lib/config/constants.js";

export function isNonEmptyString(value, { max = 500 } = {}) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

export function isSupportedProgram(value) {
  return SUPPORTED_PROGRAMS.includes(value);
}

export function isSupportedSemester(value) {
  const n = Number(value);
  return Number.isInteger(n) && SEMESTERS.includes(n);
}

export function isPositiveNumber(value, { max = Number.POSITIVE_INFINITY } = {}) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n <= max;
}

export function isValidDateString(value) {
  if (typeof value !== "string") return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(value);
}

export function requireSessionId(sessionId) {
  if (!isNonEmptyString(sessionId, { max: 200 })) {
    return { ok: false, code: "INVALID_SESSION", message: "A valid session is required." };
  }
  return { ok: true };
}
