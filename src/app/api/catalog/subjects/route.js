import { NextResponse } from "next/server";
import { listCatalogSubjects } from "@/services/catalog-service";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const program = searchParams.get("program");
  const semester = searchParams.get("semester");
  const result = await listCatalogSubjects({ program, semester });
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  return NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
}
