// Resource Discovery Engine repository (protected job writes only).
import { ENGINE_NAMES } from "../../config/constants.js";
import { getDbClient } from "../client.js";
import { fromSupabase } from "../query.js";

export const discoveryRepository = Object.freeze({
  owner: ENGINE_NAMES.DISCOVERY,
  sessionScoped: false,

  async createRun(run = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      scope: run.scope ?? null,
      config_version: run.config_version ?? run.configVersion ?? null,
      status: run.status || "pending",
      started_at: run.started_at ?? run.startedAt ?? new Date().toISOString(),
    };
    const result = await db.data.from("discovery_runs").insert(payload).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async updateRun(runId, patch = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data.from("discovery_runs").update(patch).eq("id", runId).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async recordPage(page = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      run_id: page.run_id ?? page.runId,
      url: page.url,
      section_context: page.section_context ?? page.sectionContext ?? null,
      status: page.status || "pending",
      skip_reason: page.skip_reason ?? page.skipReason ?? null,
      visited_at: page.visited_at ?? page.visitedAt ?? null,
    };
    const result = await db.data.from("discovery_pages").upsert(payload, { onConflict: "run_id,url" }).select("*").single();
    return fromSupabase(result, { single: true });
  },

  async upsertResource(resource = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const payload = {
      subject_id: resource.subject_id ?? resource.subjectId ?? null,
      applied_type: resource.applied_type ?? resource.appliedType ?? null,
      title: resource.title ?? null,
      academic_year: resource.academic_year ?? resource.academicYear ?? null,
      source_name: resource.source_name ?? resource.sourceName ?? null,
      source_url: resource.source_url ?? resource.sourceUrl ?? null,
      observed_section: resource.observed_section ?? resource.observedSection ?? null,
      observed_labels: resource.observed_labels ?? resource.observedLabels ?? null,
      access_reference: resource.access_reference ?? resource.accessReference ?? null,
      content_hash: resource.content_hash ?? resource.contentHash ?? null,
      discovery_run_id: resource.discovery_run_id ?? resource.discoveryRunId ?? null,
      status: resource.status || "pending_review",
      last_seen_at: new Date().toISOString(),
      is_active: resource.is_active ?? resource.isActive ?? true,
    };
    // Idempotent by source_url when present.
    let query = db.data.from("resources");
    if (payload.source_url) query = query.upsert(payload, { onConflict: "source_url" });
    else query = query.insert(payload);
    const result = await query.select("*").single();
    return fromSupabase(result, { single: true });
  },

  async listResources(filters = {}) {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    let query = db.data
      .from("resources")
      .select("id, subject_id, applied_type, title, academic_year, source_name, source_url, observed_section, observed_labels, access_reference, status, last_seen_at, is_active")
      .eq("is_active", true)
      .order("title", { ascending: true });
    if (filters.subjectId) query = query.eq("subject_id", filters.subjectId);
    if (filters.appliedType) query = query.eq("applied_type", filters.appliedType);
    if (filters.status) query = query.eq("status", filters.status);
    const result = await query;
    return fromSupabase(result);
  },

  async getLatestRunStatus() {
    const db = await getDbClient({ role: "service" });
    if (!db.ok) return db;
    const result = await db.data.from("discovery_runs").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle();
    return fromSupabase(result, { single: true, allowEmpty: true });
  },
});

export function getDiscoveryRepositoryStatus() {
  return { owner: ENGINE_NAMES.DISCOVERY, protectedJobOnly: true, implemented: true, dbReady: true };
}

