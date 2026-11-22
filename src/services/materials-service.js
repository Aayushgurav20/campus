import { fail } from "../lib/contracts/result.js";
import { discoveryRepository } from "../lib/db/repositories/discovery-repository.js";
import { isNonEmptyString } from "../validation/common.js";

export async function listDiscoveredMaterials({ subjectId, appliedType } = {}) {
  if (subjectId && !isNonEmptyString(subjectId, { max: 200 })) {
    return fail("INVALID_INPUT", "subjectId is invalid.");
  }
  const res = await discoveryRepository.listResources({
    subjectId: subjectId || null,
    appliedType: appliedType || null,
    status: "active",
  });
  return res;
}
