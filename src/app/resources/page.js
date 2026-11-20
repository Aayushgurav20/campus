import { Badge, Card, Container, PageTitle } from "@/components/ui";
import { getFoundationStatus } from "@/services/system-status";

export const metadata = { title: "Resources" };

export default function ResourcesPage() {
  const status = getFoundationStatus();
  const dbReady = status.boundaries.database.configured;
  const notesReady = status.boundaries.notesStorage.enabled && status.boundaries.notesStorage.configured;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Module"
          title="Resources"
          description="Syllabus-anchored discovery and personal study materials. Discovery and classification run via protected jobs; personal notes remain session-private and excluded from AI in MVP."
          actions={
            <>
              <Badge tone={dbReady ? "green" : "amber"}>{dbReady ? "DB configured" : "DB not configured"}</Badge>
              <Badge tone={notesReady ? "green" : "amber"}>{notesReady ? "Notes storage ready" : "Notes storage pending"}</Badge>
            </>
          }
        />

        <section className="grid gap-4 lg:grid-cols-3">
          <Card title="Syllabus navigation" description="Canonical syllabus is the master reference (read-only to students).">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Program/semester/subject/topic hierarchy (seeded/maintained).</li>
              <li>Topic-level anchoring for resources, PYQ signals, and planning.</li>
              <li>Catalog APIs: <code className="rounded bg-gray-100 px-1 py-0.5">/api/catalog/*</code> (DB-backed when available).</li>
            </ul>
          </Card>

          <Card title="Discovered resources" description="Resource Discovery + AI Analysis (provenance-aware).">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Discovery: protected CLI/job, link/idempotent by default, no LLM.</li>
              <li>Classification proposals preserve observed labels/sections and confidence/status.</li>
              <li>Verified stats must be deterministic; AI outputs are advisory estimates.</li>
            </ul>
          </Card>

          <Card title="Personal notes" description="Session-scoped uploads (PDF/image/text), private storage.">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Server-mediated access only; storage path scoped to session.</li>
              <li>Validation/type/size checks enforced at boundaries.</li>
              <li>Excluded from AI context in MVP; metadata/query wiring scaffolded.</li>
            </ul>
          </Card>
        </section>

        <Card title="Planned UI flow (next)" description="This page will evolve into a browsable, syllabus-first resource view.">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              "Select program/semester/subject from canonical catalog",
              "View discovered resources by topic with provenance/status badges",
              "Upload and manage personal notes per subject (session-scoped)",
              "Surface classification review/coverage gaps for maintainers (separate flow)",
            ].map((item) => (
              <div key={item} className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
                {item}
              </div>
            ))}
          </div>
        </Card>
      </Container>
    </main>
  );
}
