import { NextResponse } from "next/server";
import { listCatalogPrograms } from "@/services/catalog-service";

export async function GET() {
  const result = await listCatalogPrograms();
  return NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status: result.ok ? 200 : 503 }
  );
}
