import { NextResponse } from "next/server";
import { ensureSession } from "@/services/session-service";
import { listPersonalNotes, uploadPersonalNote, removePersonalNote } from "@/services/notes-service";
import { PERSONAL_NOTE_LIMITS } from "@/lib/config/constants";
import { validatePersonalNoteFile } from "@/validation/uploads";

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
  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId") || undefined;
  const result = await listPersonalNotes(sessionRes.data.id, { subjectId });
  const status = result.ok ? 200 : result.error?.code === "INVALID_SCOPE" ? 400 : 503;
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

  let file, subjectId;
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      file = form.get("file");
      subjectId = form.get("subjectId") || null;
    } else {
      return NextResponse.json(
        { ok: false, error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Use multipart/form-data with a 'file' field." } },
        { status: 415 }
      );
    }
  } catch {
    return NextResponse.json({ ok: false, error: { code: "INVALID_FORM", message: "Could not parse upload form." } }, { status: 400 });
  }

  if (!file || typeof file === "string") {
    return NextResponse.json({ ok: false, error: { code: "INVALID_FILE", message: "A file is required." } }, { status: 400 });
  }
  if (file.size > PERSONAL_NOTE_LIMITS.MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_FILE", message: `File exceeds maximum size of ${PERSONAL_NOTE_LIMITS.MAX_BYTES} bytes.` } },
      { status: 413 }
    );
  }
  const precheck = validatePersonalNoteFile({ name: file.name, size: file.size, type: file.type });
  if (!precheck.ok) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_FILE", message: "Personal note file validation failed.", errors: precheck.errors } },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await uploadPersonalNote(sessionRes.data.id, {
    name: file.name,
    size: file.size,
    type: file.type,
    content: buffer,
    subjectId,
  });

  const status = result.ok ? 201 : ["INVALID_FILE", "INVALID_SESSION"].includes(result.error?.code) ? 400 : 503;
  const body = {
    ok: result.ok,
    data: result.ok ? result.data : null,
    ...(result.ok ? {} : { error: result.error }),
  };
  const res = NextResponse.json(body, { status });
  return withSessionCookie(res, sessionRes);
}

export async function DELETE(request) {
  const sessionRes = await ensureSession(request);
  if (!sessionRes.ok) {
    const status = sessionRes.error?.code === "SESSION_NOT_READY" ? 503 : 401;
    return NextResponse.json({ ok: false, error: sessionRes.error }, { status });
  }
  const { searchParams } = new URL(request.url);
  const noteId = searchParams.get("id") || searchParams.get("noteId");
  if (!noteId) {
    return NextResponse.json({ ok: false, error: { code: "INVALID_INPUT", message: "note id is required." } }, { status: 400 });
  }
  const result = await removePersonalNote(sessionRes.data.id, noteId);
  const status = result.ok ? 200 : result.error?.code === "NOT_FOUND" ? 404 : result.error?.code === "INVALID_INPUT" ? 400 : 503;
  const res = NextResponse.json(
    { ok: result.ok, data: result.ok ? result.data : null, ...(result.ok ? {} : { error: result.error }) },
    { status }
  );
  return withSessionCookie(res, sessionRes);
}
