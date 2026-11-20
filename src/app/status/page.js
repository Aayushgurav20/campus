import { getFoundationStatus } from "@/services/system-status";

export const metadata = { title: "Status | Campus" };

export default function StatusPage() {
  const status = getFoundationStatus();
  return (
    <main className="mx-auto max-w-4xl p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Foundation Status</h1>
      <p className="text-sm text-gray-600">
        Phase 1 logic-first foundation. UI is intentionally minimal; boundaries and contracts are the priority.
      </p>
      <pre className="overflow-auto rounded border bg-gray-50 p-4 text-xs">
        {JSON.stringify(status, null, 2)}
      </pre>
    </main>
  );
}
