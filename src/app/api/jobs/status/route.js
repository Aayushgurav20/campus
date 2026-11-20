import { NextResponse } from "next/server";
import { discoveryEngineContract } from "@/engines/discovery/contract";
import { analysisEngineContract } from "@/engines/analysis/contract";

export async function GET() {
  // Read-only status placeholder. Protected jobs are not triggered via public HTTP.
  const [discovery, analysis] = await Promise.all([
    discoveryEngineContract.getRunStatus({}),
    analysisEngineContract.getRunStatus({}),
  ]);
  return NextResponse.json({
    ok: true,
    jobs: {
      discovery: discovery.ok ? discovery.data : { error: discovery.error },
      analysis: analysis.ok ? analysis.data : { error: analysis.error },
    },
    note: "Discovery and AI analysis run via protected CLI jobs only (not implemented in Phase 1).",
  });
}
