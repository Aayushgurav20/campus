import { fail, ok } from "../contracts/result.js";

export function fromSupabase(result, { single = false, allowEmpty = false } = {}) {
  if (!result) return fail("DB_NO_RESULT", "Database query returned no result.");
  const { data, error, count, status } = result;
  if (error) {
    return fail(error.code || "DB_ERROR", error.message || "Database query failed.", {
      details: error.details,
      hint: error.hint,
      status,
    });
  }
  if (single && data == null && !allowEmpty) {
    return fail("NOT_FOUND", "Requested record was not found.");
  }
  return ok(data, { ...(count != null ? { count } : {}) });
}

export function tableName(name) {
  // Central place for table name constants/mapping if needed later.
  return name;
}
