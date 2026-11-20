import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { generateAndPersistSchedule } from "@/services/plan-orchestration-service";

function withSessionCookie(response, sessionResult) {
  if (sessionResult?.issued && sessionResult?.setCookie) {
    response.headers.append("Set-Cookie", sessionResult.setCookie);
  }
  return response;
}

export async function POST(request, context) {
  const params = await context?.params;
  const planId = params?.planId;
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const result = await generateAndPersistSchedule(sessionRes.data.id, planId, body || {});
  const status = result.ok ? 200 : ["INVALID_SCOPE", "INVALID_INPUT", "NOT_FOUND"].includes(result.error?.code) ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}
