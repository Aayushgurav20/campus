import { NextResponse } from "next/server";
import { getCatalogTopics } from "@/services/catalog-service";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const syllabusVersionId = searchParams.get("syllabusVersionId");
  const result = await getCatalogTopics({ subjectId, syllabusVersionId });
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  return NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
}
