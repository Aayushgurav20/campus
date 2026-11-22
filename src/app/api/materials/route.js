import { NextResponse } from "next/server";
import { listDiscoveredMaterials } from "@/services/materials-service";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId") || undefined;
  const appliedType = searchParams.get("appliedType") || undefined;
  const result = await listDiscoveredMaterials({ subjectId, appliedType });
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  return NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
}
