import { NextResponse } from "next/server";
import { getCatalogSyllabusVersion } from "@/services/catalog-service";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const currentOnly = searchParams.get("currentOnly") !== "false";
  const result = await getCatalogSyllabusVersion({ subjectId, currentOnly });
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  return NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
}