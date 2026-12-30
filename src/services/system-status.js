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
  const database = getDbStatus();
  const session = getSessionConfig();
  const engines = [
    { name: discoveryEngineContract.name, executionModel: discoveryEngineContract.executionModel, owns: [...discoveryEngineContract.owns], deterministic: false, sessionScoped: false, implemented: false },
    { name: analysisEngineContract.name, executionModel: analysisEngineContract.executionModel, owns: [...analysisEngineContract.owns], deterministic: false, sessionScoped: false, implemented: false },
    { name: schedulingEngineContract.name, executionModel: schedulingEngineContract.executionModel, owns: [...schedulingEngineContract.owns], deterministic: true, sessionScoped: true, implemented: true },
    { name: progressEngineContract.name, executionModel: progressEngineContract.executionModel, owns: [...progressEngineContract.owns], deterministic: true, sessionScoped: true, implemented: true },
  ];
  return {
    phase: "phase-2-database-scaffolding",
    ready: Boolean(database.implemented && session.implemented && engines.every((engine) => engine.implemented)),
    dbReady: Boolean(database.configured),
    logicFirst: true,
    uiPriority: "secondary",
    nodeEnv: env.nodeEnv,
    catalog: {
      supportedPrograms: [...SUPPORTED_PROGRAMS],
      supportedSemesters: [...SEMESTERS],
    },
    boundaries: {
      session,
      database,
      notesStorage: getNotesStorageStatus(),
      aiAdapter: getAiAdapterStatus(),
      engines,
      protectedJobs: [
        { name: "discovery", enabled: env.jobs.discoveryEnabled, cliOnly: true, requiresJobKey: Boolean(env.jobs.discoveryJobToken), implemented: false },
        { name: "analysis", enabled: env.jobs.analysisEnabled, cliOnly: true, requiresJobKey: Boolean(env.jobs.analysisJobToken), implemented: false },
      ],
    },
    publicConfig: getPublicConfig(),
  };
}
