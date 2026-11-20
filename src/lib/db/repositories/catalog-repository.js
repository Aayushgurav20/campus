// Catalog/syllabus repository (read-only to students; seeded/maintained).
import { fail } from "../../contracts/result.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";
import { isSupportedSemester } from "../../../validation/common.js";

export const catalogRepository = Object.freeze({
  owner: "catalog",
  sessionScoped: false,
  async listPrograms() {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("programs")
      .select("id, code, name, university, is_active")
      .eq("is_active", true)
      .order("name");
    return fromSupabase(result);
  },

  async listAcademicTerms(programId) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data
      .from("academic_terms")
      .select("id, program_id, semester_no, label, sequence_no")
      .eq("program_id", programId)
      .order("sequence_no");
    return fromSupabase(result);
  },

  async listSubjectsByTerm(programId, semesterNo) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    if (!isSupportedSemester(semesterNo)) return fail("INVALID_INPUT", "Unsupported semester.");
    const term = await db.data
      .from("academic_terms")
      .select("id")
      .eq("program_id", programId)
      .eq("semester_no", Number(semesterNo))
      .maybeSingle();
    const termRes = fromSupabase(term, { single: true, allowEmpty: true });
    if (!termRes.ok) return termRes;
    if (!termRes.data) return { ok: true, data: [] };
    const result = await db.data
      .from("subjects")
      .select("id, program_id, academic_term_id, code, name")
      .eq("academic_term_id", termRes.data.id)
      .order("name");
    return fromSupabase(result);
  },

  async getSyllabusVersion(subjectId, options = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let query = db.data
      .from("syllabus_versions")
      .select("id, subject_id, version_label, source_ref, effective_date, status, is_current, created_at")
      .eq("subject_id", subjectId);
    if (options.versionId) query = query.eq("id", options.versionId);
    else if (options.currentOnly !== false) query = query.eq("is_current", true);
    const result = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },

  async listCanonicalTopics(subjectId, syllabusVersionId = null) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let versionId = syllabusVersionId;
    if (!versionId) {
      const v = await this.getSyllabusVersion(subjectId, { currentOnly: true });
      if (!v.ok) return v;
      versionId = v.data?.id || null;
    }
    if (!versionId) return { ok: true, data: [] };
    const result = await db.data
      .from("syllabus_topics")
      .select("id, syllabus_unit_id, syllabus_version_id, subject_id, code, name, normalized_name, sequence_no, syllabus_units(unit_no, title)")
      .eq("subject_id", subjectId)
      .eq("syllabus_version_id", versionId)
      .order("sequence_no", { ascending: true, nullsFirst: false });
    return fromSupabase(result);
  },
});

export function getCatalogRepositoryStatus() {
  return { owner: "catalog", implemented: true, readOnlyToStudents: true, dbReady: true };
}

