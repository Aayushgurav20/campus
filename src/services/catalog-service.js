import { fail } from "../lib/contracts/result.js";
import { catalogRepository } from "../lib/db/repositories/catalog-repository.js";
import { isSupportedProgram } from "../validation/common.js";
import { PROGRAMS } from "../lib/config/constants.js";

function resolveProgramId(programs, programCodeOrId) {
  if (!programCodeOrId) return null;
  const byId = programs.find((p) => p.id === programCodeOrId);
  if (byId) return byId.id;
  const normalized = String(programCodeOrId).trim();
  const map = {
    BSC_CS: "BSC_CS",
    "BSc CS": "BSC_CS",
    BSC_IT: "BSC_IT",
    "BSc IT": "BSC_IT",
  };
  const code = map[normalized] || normalized;
  const byCode = programs.find((p) => p.code === code);
  return byCode?.id || null;
}

export async function listCatalogPrograms() {
  return catalogRepository.listPrograms();
}

export async function listCatalogSubjects({ program, semester }) {
  const programsRes = await catalogRepository.listPrograms();
  if (!programsRes.ok) return programsRes;
  const programId = resolveProgramId(programsRes.data || [], program);
  if (!programId) return fail("INVALID_INPUT", "Unknown or unsupported program.");
  return catalogRepository.listSubjectsByTerm(programId, semester);
}

export async function getCatalogTopics({ subjectId, syllabusVersionId }) {
  if (!subjectId) return fail("INVALID_INPUT", "subjectId is required.");
  return catalogRepository.listCanonicalTopics(subjectId, syllabusVersionId || null);
}

export async function getCatalogSyllabusVersion({ subjectId, currentOnly = true }) {
  if (!subjectId) return fail("INVALID_INPUT", "subjectId is required.");
  return catalogRepository.getSyllabusVersion(subjectId, { currentOnly });
}
