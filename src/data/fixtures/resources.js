// Schema-aligned resource/discovery fixtures.

import { fixtureSubjects } from "./catalog.js";
import { fixtureSession } from "./session.js";

export const fixtureDiscoveryRun = Object.freeze({
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01",
  scope: { programs: ["BSC_CS"], semester: 5 },
  config_version: "discovery-v0",
  status: "completed",
  started_at: "2026-11-19T10:00:00.000Z",
  completed_at: "2026-11-19T10:05:00.000Z",
  summary: { pages_visited: 3, resources_seen: 2, resources_new: 1 },
  error_summary: null,
});

export const fixtureResource = Object.freeze({
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01",
  subject_id: fixtureSubjects[0].id,
  applied_type: "PYQ",
  title: "AI Dec 2024",
  academic_year: "2024",
  source_name: "MU E-next",
  source_url: "https://example.invalid/enext/ai-dec-2024.pdf",
  observed_section: { program: "BSc IT" }, // preserved original section label (mis-categorisation case)
  observed_labels: { original_title: "AI Question Paper" },
  access_reference: "https://example.invalid/enext/ai-dec-2024.pdf",
  content_hash: "sha256:fixture-hash-ai-dec-2024",
  discovery_run_id: fixtureDiscoveryRun.id,
  status: "active",
  is_active: true,
});

export const fixtureResourceClassification = Object.freeze({
  id: "ffffffff-ffff-4fff-8fff-fffffffffff1",
  resource_id: fixtureResource.id,
  run_id: null,
  observed: { section: "BSc IT", title: "AI Question Paper" },
  proposed: {
    applied_type: "PYQ",
    subject_id: fixtureSubjects[0].id,
    title: "AI Dec 2024",
    academic_year: "2024",
  },
  confidence: 0.93,
  provenance: "ai_estimate",
  model: "fixture-model",
  prompt_version: "classify-v0",
  threshold_applied: 0.9,
  status: "pending_review",
  reason: "Observed in BSc IT section but content/title indicate BSc CS AI PYQ.",
});

export const fixturePersonalNote = Object.freeze({
  id: "12121212-1212-4212-8212-121212121212",
  session_id: fixtureSession.id,
  subject_id: fixtureSubjects[0].id,
  original_filename: "unit1-notes.pdf",
  storage_path: `notes/${fixtureSession.id}/12121212-1212-4212-8212-121212121212/unit1-notes.pdf`,
  mime_type: "application/pdf",
  size_bytes: 102400,
  checksum: null,
  uploaded_at: "2026-11-20T09:15:00.000Z",
  deleted_at: null,
});
