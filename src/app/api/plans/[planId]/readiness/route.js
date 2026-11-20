import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { getLatestReadiness } from "@/services/plan-service";

function withSessionCookie(response, sessionResult) {
  if (sessionResult?.issued && sessionResult?.setCookie) {
    response.headers.append("Set-Cookie", sessionResult.setCookie);
  }
  return response;
}

export async function GET(request, context) {
  const params = await context?.params;
  const planId = params?.planId;
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  const result = await getLatestReadiness(sessionRes.data.id, planId);
  const status = result.ok ? 200 : result.error?.code === "INVALID_SCOPE" ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}