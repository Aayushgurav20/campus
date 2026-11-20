import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6 space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">Campus (Phase 1 Foundation)</h1>
        <p className="text-sm text-gray-600">
          Logic-first scaffold for the four-engine architecture: Resource Discovery, AI Analysis,
          Scheduling, and Progress. UI is secondary in this phase.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">Modules (placeholders)</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li><Link className="underline" href="/resources">Resources</Link></li>
          <li><Link className="underline" href="/exam-prep">Exam Preparation</Link></li>
          <li><Link className="underline" href="/status">Foundation Status</Link></li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-medium">API boundaries (stubs)</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          <li><code>GET /api/health</code> — foundation/config/contract status</li>
          <li><code>GET /api/session</code> — session resolution placeholder</li>
          <li><code>GET /api/jobs/status</code> — protected job status read (no triggers)</li>
        </ul>
      </section>
    </main>
  );
}
