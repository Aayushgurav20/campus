import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { getExamPlan } from "@/services/plan-service";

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
  const result = await getExamPlan(sessionRes.data.id, planId);
  const status = result.ok ? (result.data ? 200 : 404) : result.error?.code === "INVALID_SCOPE" ? 400 : 503;
  const body = result.ok && !result.data
    ? { ok: false, error: { code: "NOT_FOUND", message: "Exam plan not found." } }
    : { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) };
  const res = NextResponse.json(body, { status });
  return withSessionCookie(res, sessionRes);
}
