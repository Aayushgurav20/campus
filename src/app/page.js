import Link from "next/link";
import { getFoundationStatus } from "@/services/system-status";
import { Badge, Card, Container, KeyValue, PageTitle } from "@/components/ui";

const modules = [
  {
    href: "/resources",
    title: "Resources",
    description: "Syllabus-anchored resources, discovery/classification status, and session-private personal notes.",
    chips: ["Discovery", "Classification", "Personal Notes"],
  },
  {
    href: "/exam-prep",
    title: "Exam Preparation",
    description: "Syllabus-bound plans, deterministic scheduling/progress, readiness, and guarded assistant context.",
    chips: ["Scheduling", "Progress", "Readiness", "Assistant"],
  },
  {
    href: "/status",
    title: "System Status",
    description: "Foundation phase, engine boundaries, configuration readiness, and API/job contract status.",
    chips: ["Health", "Boundaries", "Config"],
  },
];

export default function Home() {
  const status = getFoundationStatus();
  const db = status.boundaries.database;
  const session = status.boundaries.session;
  const notes = status.boundaries.notesStorage;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Mumbai University · BSc CS / BSc IT"
          title="Campus MVP workspace"
          description="Logic-first four-engine architecture (Resource Discovery, AI Analysis, Scheduling, Progress). UI is intentionally minimal while core contracts and data flows are built."
          actions={<Badge tone="blue">{status.phase}</Badge>}
        />

        <section className="grid gap-4 md:grid-cols-3">
          {modules.map((mod) => (
            <Link key={mod.href} href={mod.href} className="group block">
              <Card className="h-full transition group-hover:-translate-y-0.5 group-hover:border-gray-300 group-hover:shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-gray-900">{mod.title}</h2>
                    <span className="text-sm text-gray-400 transition group-hover:text-gray-700">Open →</span>
                  </div>
                  <p className="text-sm leading-6 text-gray-600">{mod.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {mod.chips.map((chip) => (
                      <Badge key={chip}>{chip}</Badge>
                    ))}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card title="Integration readiness" description="Safe scaffolding in place; live operations require configured Supabase/migrations.">
            <dl>
              <KeyValue label="Database" value={db.configured ? "Configured" : "Not configured"} />
              <KeyValue label="DB scaffolding ready" value={db.readyForCredentials ? "Yes" : "No"} />
              <KeyValue label="Session persistence" value={session.readyForCredentials ? "Scaffolded" : "Not ready"} />
              <KeyValue label="Notes storage" value={notes.configured && notes.enabled ? "Configured" : "Not configured/enabled"} />
            </dl>
          </Card>

          <Card title="Engine boundaries" description="Ownership and execution models (stubs/contracts wired).">
            <ul className="space-y-2 text-sm text-gray-700">
              {status.boundaries.engines.map((engine) => (
                <li key={engine.name} className="rounded-lg bg-gray-50 px-3 py-2">
                  <p className="font-medium text-gray-900">{engine.name}</p>
                  <p className="text-xs text-gray-500">{engine.executionModel}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="API surface" description="Status, catalog, and session-scoped scaffolding (DB-backed when configured).">
            <ul className="space-y-1.5 text-sm text-gray-700">
              <li><code className="rounded bg-gray-100 px-1.5 py-0.5">GET /api/health</code> · <code className="rounded bg-gray-100 px-1.5 py-0.5">/api/jobs/status</code></li>
              <li><code className="rounded bg-gray-100 px-1.5 py-0.5">GET /api/session</code> · <code className="rounded bg-gray-100 px-1.5 py-0.5">/api/session/context</code></li>
              <li><code className="rounded bg-gray-100 px-1.5 py-0.5">GET /api/catalog/*</code> (programs, subjects, topics)</li>
              <li><code className="rounded bg-gray-100 px-1.5 py-0.5">GET|POST /api/plans</code> · <code className="rounded bg-gray-100 px-1.5 py-0.5">/api/plans/:id/*</code></li>
              <li><code className="rounded bg-gray-100 px-1.5 py-0.5">GET|POST|DELETE /api/notes</code></li>
            </ul>
          </Card>
        </section>
      </Container>
    </main>
  );
}
