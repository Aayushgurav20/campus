import { fail } from "../lib/contracts/result.js";
import { sessionRepository } from "../lib/db/repositories/session-repository.js";
import { isNonEmptyString } from "../validation/common.js";

export async function getSessionContext(sessionId) {
  if (!isNonEmptyString(sessionId, { max: 200 })) return fail("INVALID_SESSION", "A valid session is required.");
  const session = await sessionRepository.getSession({ id: sessionId });
  if (!session.ok) return session;
  if (!session.data) return fail("SESSION_NOT_FOUND", "Session not found.");
  const ctx = session.data.session_contexts || session.data.sessionContexts || null;
  // session_contexts may be array depending on select shape; normalize
  const normalized = Array.isArray(ctx) ? ctx[0] || null : ctx;
  return { ok: true, data: normalized };
}

export async function saveSessionContext(sessionId, input = {}) {
  if (!isNonEmptyString(sessionId, { max: 200 })) return fail("INVALID_SESSION", "A valid session is required.");
  const context = {
    program_id: input.programId ?? input.program_id ?? null,
    academic_term_id: input.academicTermId ?? input.academic_term_id ?? null,
    selected_subject_ids: Array.isArray(input.selectedSubjectIds) ? input.selectedSubjectIds : (input.selected_subject_ids ?? []),
    selected_topic_ids: Array.isArray(input.selectedTopicIds) ? input.selectedTopicIds : (input.selected_topic_ids ?? []),
  };
  return sessionRepository.upsertSessionContext(sessionId, context);
}
