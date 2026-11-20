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
          description="Current phase, configuration readiness, and engine/service boundaries. Logic and contracts are prioritized over UI."
          actions={<Badge tone="blue">{status.phase}</Badge>}
        />

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card title="Database">
            <dl>
              <KeyValue label="Configured" value={boolBadge(database.configured)} />
              <KeyValue label="Provider" value={database.provider} />
              <KeyValue label="Scaffolding ready" value={boolBadge(database.readyForCredentials)} />
            </dl>
          </Card>
          <Card title="Session">
            <dl>
              <KeyValue label="Anonymous" value={boolBadge(session.anonymous, { trueTone: "blue" })} />
              <KeyValue label="Server-issued" value={boolBadge(session.serverIssued)} />
              <KeyValue label="DB persistence wired" value={boolBadge(session.implemented, { trueLabel: "Yes", falseLabel: "Pending config/apply" })} />
            </dl>
          </Card>
          <Card title="Notes storage">
            <dl>
              <KeyValue label="Enabled" value={boolBadge(notesStorage.enabled)} />
              <KeyValue label="Configured" value={boolBadge(notesStorage.configured)} />
              <KeyValue label="Private + session-scoped" value={boolBadge(notesStorage.privateOnly && notesStorage.sessionScoped)} />
            </dl>
          </Card>
          <Card title="AI adapter">
            <dl>
              <KeyValue label="Enabled" value={boolBadge(aiAdapter.enabled)} />
              <KeyValue label="Configured" value={boolBadge(aiAdapter.configured)} />
              <KeyValue label="Server-only" value={boolBadge(aiAdapter.serverOnly, { trueTone: "blue" })} />
            </dl>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card title="Engine contracts" description="Execution model and owned data boundaries.">
            <div className="space-y-3">
              {engines.map((engine) => (
                <div key={engine.name} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-gray-900">{engine.name}</p>
                    <Badge tone="gray">{engine.executionModel}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-gray-600">Owns: {engine.owns.join(", ")}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Protected jobs & catalog" description="Out-of-band jobs are not publicly triggerable.">
            <dl className="mb-4">
              <KeyValue label="Discovery job enabled" value={boolBadge(protectedJobs.discovery.enabled)} />
              <KeyValue label="Analysis job enabled" value={boolBadge(protectedJobs.analysis.enabled)} />
              <KeyValue label="Supported programs" value={status.catalog.supportedPrograms.join(", ")} />
              <KeyValue label="Semesters" value={status.catalog.supportedSemesters.join(", ")} />
              <KeyValue
                label="Live catalog probe"
                value={boolBadge(catalogProbe.ok, { trueLabel: "Reachable", falseLabel: catalogProbe.error?.code || "Unavailable", trueTone: "green", falseTone: "amber" })}
              />
            </dl>
            <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800 ring-1 ring-inset ring-blue-100">
              <p>`/api/session` issues/persists a session cookie only when Supabase is configured and migrations are applied.</p>
              <p className="mt-1">Catalog, notes, plans, and session-context APIs are scaffolded/DB-ready and return structured unavailable errors when not configured.</p>
              {!catalogProbe.ok && catalogProbe.error?.message ? (
                <p className="mt-2 text-xs text-blue-700">Probe: {catalogProbe.error.message}</p>
              ) : null}
            </div>
          </Card>
        </section>

        <Card title="Raw foundation payload" description="Full status object returned by getFoundationStatus() / api/health.">
          <details className="group">
            <summary className="cursor-pointer list-none text-sm font-medium text-gray-700 hover:text-gray-900">
              <span className="group-open:hidden">Show JSON</span>
              <span className="hidden group-open:inline">Hide JSON</span>
            </summary>
            <pre className="mt-3 overflow-auto rounded-lg border border-gray-200 bg-gray-50 p-4 text-xs leading-5 text-gray-800">
              {JSON.stringify(status, null, 2)}
            </pre>
          </details>
        </Card>
      </Container>
    </main>
  );
}
