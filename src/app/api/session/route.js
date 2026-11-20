import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { getSessionConfig } from "@/lib/session/session";

export async function GET(request) {
  const result = await ensureSession(request);
  const status = result.ok ? 200 : result.error?.code === "SESSION_NOT_READY" ? 503 : 401;
  const response = NextResponse.json(
    {
      ok: result.ok,
      session: result.ok ? result.data : null,
      issued: Boolean(result.issued),
      config: getSessionConfig(),
      ...(result.ok ? {} : { error: result.error }),
    },
    { status }
  );
  if (result.ok && result.issued && result.setCookie) {
    response.headers.append("Set-Cookie", result.setCookie);
  }
  return response;
}
