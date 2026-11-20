import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { getSessionContext, saveSessionContext } from "@/services/session-context-service";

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
  const ctx = await getSessionContext(sessionRes.data.id);
  const status = ctx.ok ? 200 : ctx.error?.code === "NOT_FOUND" ? 404 : 503;
  const res = NextResponse.json(
    { ok: ctx.ok, sessionId: sessionRes.data.id, context: ctx.ok ? ctx.data : null, ...(ctx.ok ? {} : { error: ctx.error }) },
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
  const saved = await saveSessionContext(sessionRes.data.id, body || {});
  const status = saved.ok ? 200 : saved.error?.code?.startsWith("INVALID") ? 400 : 503;
  const res = NextResponse.json(
    { ok: saved.ok, sessionId: sessionRes.data.id, context: saved.ok ? saved.data : null, ...(saved.ok ? {} : { error: saved.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}
