export const metadata = { title: "Exam Preparation | Campus" };

export default function ExamPrepPage() {
  return (
    <main className="mx-auto max-w-3xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Exam Preparation</h1>
      <p className="text-sm text-gray-600">
        Phase 1 placeholder. Logic-first wiring: session/onboarding, syllabus-bound plans, deterministic
        scheduling/progress/readiness engines, and guarded assistant will be connected in later phases.
      </p>
      <ul className="list-disc pl-5 text-sm space-y-1">
        <li>Scheduling Engine: deterministic, no AI/network, owns schedule versions/tasks (stub).</li>
        <li>Progress Engine: deterministic events/coverage/readiness snapshots, no AI (stub).</li>
        <li>AI Analysis/Assistant: provider-adapter boundary, server-only, disabled until configured (stub).</li>
      </ul>
    </main>
  );
}
