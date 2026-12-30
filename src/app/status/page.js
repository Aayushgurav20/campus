import { getFoundationStatus } from "@/services/system-status";
import { listCatalogPrograms } from "@/services/catalog-service";
import { Badge, Card, Container, KeyValue, PageTitle } from "@/components/ui";

export const instant = false;
export const metadata = { title: "Status" };

function boolBadge(value, { trueLabel = "Yes", falseLabel = "No", trueTone = "green", falseTone = "amber" } = {}) {
  return <Badge tone={value ? trueTone : falseTone}>{value ? trueLabel : falseLabel}</Badge>;
}

export default async function StatusPage() {
  const status = getFoundationStatus();
  const catalogProbe = await listCatalogPrograms().catch((e) => ({
    ok: false,
    error: { code: "PROBE_FAILED", message: e?.message || "Catalog probe failed" },
  }));
  const { database, session, notesStorage, aiAdapter, engines, protectedJobs } = status.boundaries;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="System"
          title="Foundation & integration status"
          description="Current phase, configuration readiness, and engine/service boundaries for this MVP."
          actions={
            <>
              <Badge tone={status.ready ? "green" : "amber"}>{status.ready ? "Core engines ready" : "Foundation incomplete"}</Badge>
              <Badge tone={status.dbReady ? "green" : "amber"}>{status.dbReady ? "DB configured" : "DB not configured"}</Badge>
              <Badge tone={catalogProbe.ok ? "green" : "amber"}>{catalogProbe.ok ? "Catalog read OK" : "Catalog read failed"}</Badge>
            </>
          }
        />

        <section className="grid gap-4 md:grid-cols-2">
          <Card title="Project phase" description="Scaffolding and implementation progress marker.">
            <dl className="divide-y-2 divide-[var(--border-soft)]/30">
              <KeyValue label="Phase" value={status.phase} />
              <KeyValue label="Ready" value={String(status.ready)} />
              <KeyValue label="DB ready" value={String(status.dbReady)} />
              <KeyValue label="Catalog probe" value={catalogProbe.ok ? `OK (${(catalogProbe.data || []).length} programs)` : "Failed"} />
            </dl>
          </Card>

          <Card title="Catalog probe" description="Live catalog read via the service layer (read-only).">
            <dl className="divide-y-2 divide-[var(--border-soft)]/30">
              <KeyValue label="Status" value={catalogProbe.ok ? "Success" : "Failure"} />
              <KeyValue label="Programs found" value={catalogProbe.ok ? String((catalogProbe.data || []).length) : "n/a"} />
              {!catalogProbe.ok ? (
                <div className="py-2 text-sm font-semibold text-[var(--brand-strong)]">
                  {catalogProbe.error?.code}: {catalogProbe.error?.message}
                </div>
              ) : null}
            </dl>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card title="Database" description="Supabase/PostgreSQL configuration and repository wiring.">
            <dl className="divide-y-2 divide-[var(--border-soft)]/30">
              <KeyValue label="Configured" value={String(database.configured)} />
              <KeyValue label="URL configured" value={String(database.hasUrl)} />
              <KeyValue label="Service role configured" value={String(database.hasServiceKey)} />
              <KeyValue label="Anon key configured" value={String(database.hasAnonKey)} />
              <KeyValue label="Client implementation" value={database.implemented ? "Present" : "Missing"} />
            </dl>
          </Card>

          <Card title="Session, notes, AI" description="Runtime boundaries for session-scoped data and optional integrations.">
            <dl className="divide-y-2 divide-[var(--border-soft)]/30">
              <KeyValue label="Anonymous session" value={String(session.anonymous)} />
              <KeyValue label="Server issued" value={String(session.serverIssued)} />
              <KeyValue label="Session persistence" value={session.implemented ? (database.configured ? "Ready" : "Wired; DB not configured") : "Not implemented"} />
              <KeyValue label="Notes storage enabled" value={String(notesStorage.enabled)} />
              <KeyValue label="Notes storage configured" value={String(notesStorage.configured)} />
              <KeyValue label="AI adapter enabled" value={String(aiAdapter.enabled)} />
              <KeyValue label="AI provider configured" value={String(aiAdapter.configured)} />
            </dl>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card title="Engines" description="Contract-first engine boundaries and implementation status.">
            <ul className="space-y-2">
              {engines.map((engine) => (
                <li key={engine.name} className="flex items-center justify-between gap-3 rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 shadow-[2px_2px_0_var(--border)]">
                  <div>
                    <p className="text-sm font-extrabold text-[var(--foreground)]">{engine.name}</p>
                    <p className="text-xs font-semibold text-[var(--muted)]">
                      Deterministic: {String(engine.deterministic)} · Session scoped: {String(engine.sessionScoped)}
                    </p>
                  </div>
                  {boolBadge(engine.implemented, { trueLabel: "Implemented", falseLabel: "Contract only", trueTone: "green", falseTone: "blue" })}
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Protected jobs" description="CLI-only jobs (not exposed as public routes).">
            <ul className="space-y-2">
              {protectedJobs.map((job) => (
                <li key={job.name} className="flex items-center justify-between gap-3 rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 shadow-[2px_2px_0_var(--border)]">
                  <div>
                    <p className="text-sm font-extrabold text-[var(--foreground)]">{job.name}</p>
                    <p className="text-xs font-semibold text-[var(--muted)]">
                      Enabled: {String(job.enabled)} · CLI only: {String(job.cliOnly)} · Job key required: {String(job.requiresJobKey)}
                    </p>
                  </div>
                  {boolBadge(job.implemented, { trueLabel: "Stub ready", falseLabel: "Placeholder", trueTone: "blue", falseTone: "amber" })}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </Container>
    </main>
  );
}
