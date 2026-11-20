import { NextResponse } from "next/server";
import { getFoundationStatus } from "@/services/system-status";

export async function GET() {
  const status = getFoundationStatus();
  return NextResponse.json({
    ok: true,
    service: "campus",
    ...status,
  });
}
