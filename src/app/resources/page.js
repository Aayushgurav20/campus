export const metadata = { title: "Resources | Campus" };

export default function ResourcesPage() {
  return (
    <main className="mx-auto max-w-3xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Resources</h1>
      <p className="text-sm text-gray-600">
        Phase 1 placeholder. Logic-first wiring: syllabus-anchored navigation, discovered/classified
        resources, and session-private personal notes will be connected via services/contracts in later phases.
      </p>
      <ul className="list-disc pl-5 text-sm space-y-1">
        <li>Resource Discovery Engine: protected job, no LLM, coverage reporting (stub).</li>
        <li>AI Analysis/Classification: proposals with provenance, review/threshold rules (stub).</li>
        <li>Personal notes: private storage, session-scoped, excluded from AI (stub).</li>
      </ul>
    </main>
  );
}
