import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { createExamPlan, listExamPlans } from "@/services/plan-service";

function withSessionCookie(response, sessionResult) {
  if (sessionResult?.issued && sessionResult?.setCookie) {
    response.headers.append("Set-Cookie", sessionResult.setCookie);
  }
  return response;
}

export async function GET(request) {
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  const result = await listExamPlans(sessionRes.data.id);
  const status = result.ok ? 200 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}

export async function POST(request) {
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const result = await createExamPlan(sessionRes.data.id, body || {});
  const status = result.ok ? 201 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}
