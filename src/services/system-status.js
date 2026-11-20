import { getPublicConfig, getServerEnv } from "../lib/config/env.js";
import { getAiAdapterStatus } from "../lib/ai/provider-adapter.js";
import { getDbStatus } from "../lib/db/client.js";
import { getNotesStorageStatus } from "../lib/storage/notes-storage.js";
import { getSessionConfig } from "../lib/session/session.js";
import { discoveryEngineContract } from "../engines/discovery/contract.js";
import { analysisEngineContract } from "../engines/analysis/contract.js";
import { schedulingEngineContract } from "../engines/scheduling/contract.js";
import { progressEngineContract } from "../engines/progress/contract.js";
import { SUPPORTED_PROGRAMS, SEMESTERS } from "../lib/config/constants.js";

export function getFoundationStatus() {
  const env = getServerEnv();
  return {
    phase: "phase-2-database-scaffolding",
    logicFirst: true,
    uiPriority: "secondary",
    nodeEnv: env.nodeEnv,
    catalog: {
      supportedPrograms: [...SUPPORTED_PROGRAMS],
      supportedSemesters: [...SEMESTERS],
    },
    boundaries: {
      session: getSessionConfig(),
      database: getDbStatus(),
      notesStorage: getNotesStorageStatus(),
      aiAdapter: getAiAdapterStatus(),
      engines: [
        { name: discoveryEngineContract.name, executionModel: discoveryEngineContract.executionModel, owns: [...discoveryEngineContract.owns] },
        { name: analysisEngineContract.name, executionModel: analysisEngineContract.executionModel, owns: [...analysisEngineContract.owns] },
        { name: schedulingEngineContract.name, executionModel: schedulingEngineContract.executionModel, owns: [...schedulingEngineContract.owns] },
        { name: progressEngineContract.name, executionModel: progressEngineContract.executionModel, owns: [...progressEngineContract.owns] },
      ],
      protectedJobs: {
        discovery: { enabled: env.jobs.discoveryEnabled, implemented: false },
        analysis: { enabled: env.jobs.analysisEnabled, implemented: false },
      },
    },
    publicConfig: getPublicConfig(),
  };
}
