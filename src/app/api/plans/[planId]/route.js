import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { getExamPlan, updateExamPlanStatus, deleteExamPlan } from "@/services/plan-service";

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

export async function PATCH(request, context) {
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
    return NextResponse.json({ ok: false, error: { code: "INVALID_JSON", message: "Request body must be valid JSON." } }, { status: 400 });
  }
  const statusValue = body?.status;
  if (statusValue == null) {
    return NextResponse.json({ ok: false, error: { code: "INVALID_INPUT", message: "status is required." } }, { status: 400 });
  }
  const result = await updateExamPlanStatus(sessionRes.data.id, planId, statusValue);
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : result.error?.code === "NOT_FOUND" ? 404 : result.error?.code === "INVALID_SCOPE" ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}

export async function DELETE(request, context) {
  const params = await context?.params;
  const planId = params?.planId;
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  const result = await deleteExamPlan(sessionRes.data.id, planId);
  const status = result.ok ? 200 : result.error?.code === "INVALID_INPUT" ? 400 : result.error?.code === "NOT_FOUND" ? 404 : result.error?.code === "INVALID_SCOPE" ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}
