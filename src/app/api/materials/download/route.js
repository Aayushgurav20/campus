import { NextResponse } from "next/server";

const ALLOWED_E_NEXT_HOSTS = ["e-next.in"];
const ALLOWED_FILE_HOSTS = [
  "drive.google.com",
  "drive.usercontent.google.com",
  "docs.google.com",
  "lh3.googleusercontent.com",
];

function isAllowedSource(src) {
  try {
    const u = new URL(String(src || ""));
    return u.protocol === "https:" && (u.hostname === "e-next.in" || u.hostname.endsWith(".e-next.in"));
  } catch {
    return false;
  }
}

function isAllowedUpstreamUrl(src) {
  try {
    const u = new URL(String(src || ""));
    if (u.protocol !== "https:") return false;
    return (
      ALLOWED_E_NEXT_HOSTS.some((host) => u.hostname === host || u.hostname.endsWith(`.${host}`)) ||
      ALLOWED_FILE_HOSTS.includes(u.hostname)
    );
  } catch {
    return false;
  }
}

async function fetchAllowed(url, init = {}, maxRedirects = 5) {
  let currentUrl = url;
  for (let i = 0; i <= maxRedirects; i += 1) {
    if (!isAllowedUpstreamUrl(currentUrl)) {
      throw new Error("Upstream URL is not allowed.");
    }
    const res = await fetch(currentUrl, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    if (![301, 302, 303, 307, 308].includes(res.status)) return res;
    const location = res.headers.get("location");
    if (!location) return res;
    currentUrl = new URL(location, currentUrl).toString();
  }
  throw new Error("Too many upstream redirects.");
}

function safeFilename(input, fallback = "material") {
  const base = String(input || fallback)
    .replace(/[\r\n\t]/g, " ")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || fallback;
  return base;
}

function filenameFromDisposition(disposition) {
  if (!disposition) return null;
  const utf8 = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8?.[1]) {
    try { return decodeURIComponent(utf8[1]); } catch { return utf8[1]; }
  }
  const plain = disposition.match(/filename\s*=\s*"?([^";]+)"?/i);
  return plain?.[1] || null;
}

function extFromName(name = "") {
  try {
    const s = String(name || "");
    const path = s.includes("://") ? new URL(s).pathname : s;
    const m = path.toLowerCase().match(/\.([a-z0-9]{2,5})(?:$|[?#])/i);
    return m ? `.${m[1]}` : "";
  } catch {
    const m = String(name || "").toLowerCase().match(/\.([a-z0-9]{2,5})(?:$|[?#])/i);
    return m ? `.${m[1]}` : "";
  }
}

function extFromContentType(ct = "") {
  const t = String(ct).toLowerCase();
  if (t.includes("pdf")) return ".pdf";
  if (t.includes("zip")) return ".zip";
  if (t.includes("msword")) return ".doc";
  if (t.includes("officedocument.wordprocessingml") || t.includes("wordprocessingml")) return ".docx";
  if (t.includes("officedocument.presentationml") || t.includes("presentationml")) return ".pptx";
  if (t.includes("presentation")) return ".ppt";
  if (t.includes("officedocument.spreadsheetml") || t.includes("spreadsheetml")) return ".xlsx";
  if (t.includes("spreadsheet") || t.includes("excel")) return ".xls";
  if (t.includes("png")) return ".png";
  if (t.includes("jpeg") || t.includes("jpg")) return ".jpg";
  if (t.includes("text/plain")) return ".txt";
  return "";
}

async function extractDirectUrlFromEnextView(viewUrl) {
  try {
    const res = await fetchAllowed(viewUrl, {
      headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" },
    });
    if (!res.ok) return null;
    const html = await res.text();
    // Prefer explicit Google Drive download/export URL if present
    const ucMatch = html.match(/https:\/\/drive\.google\.com\/uc\?[^"'<>\\\s]*export=download[^"'<>\\\s]*id=([a-zA-Z0-9_-]+)/i)
      || html.match(/https:\/\/drive\.google\.com\/uc\?[^"'<>\\\s]*id=([a-zA-Z0-9_-]+)[^"'<>\\\s]*export=download/i);
    if (ucMatch?.[1]) return `https://drive.google.com/uc?export=download&id=${ucMatch[1]}`;
    const fileMatch = html.match(/https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (fileMatch?.[1]) return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
    // Generic direct file link fallback (rare), restricted to approved upstream hosts.
    const direct = html.match(/href=["'](https:\/\/[^"']+\.(?:pdf|zip|docx?|pptx?|xlsx?)(?:\?[^"']*)?)["']/i);
    if (direct?.[1] && isAllowedUpstreamUrl(direct[1])) return direct[1];
    return null;
  } catch {
    return null;
  }
}

async function resolveDownloadSource(src) {
  try {
    const u = new URL(src);
    if (u.hostname === "e-next.in" && u.pathname.startsWith("/view/")) {
      const direct = await extractDirectUrlFromEnextView(src);
      if (direct) return direct;
    }
  } catch {
    // fall through
  }
  return src;
}

function buildAttachmentName(title, upstreamDisposition, upstreamType, fallbackUrl) {
  const dispName = filenameFromDisposition(upstreamDisposition);
  const titleName = safeFilename(title || "");
  let name = "";

  if (titleName && /\.[a-z0-9]{2,5}$/i.test(titleName)) {
    name = titleName;
  } else if (dispName && /\.[a-z0-9]{2,5}$/i.test(dispName)) {
    // Prefer upstream's real filename (keeps correct extension) when title lacks one
    name = safeFilename(dispName);
  } else if (titleName) {
    name = titleName;
  } else if (dispName) {
    name = safeFilename(dispName);
  }

  if (!name) {
    try {
      const p = new URL(fallbackUrl).pathname.split("/").filter(Boolean).pop() || "material";
      name = safeFilename(decodeURIComponent(p));
    } catch {
      name = "material";
    }
  }

  if (!/\.[a-z0-9]{2,5}$/i.test(name)) {
    const ext = extFromName(dispName) || extFromName(fallbackUrl) || extFromContentType(upstreamType);
    name += ext;
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) {
    name += ".bin";
  }
  return name;
}

async function fetchUpstream(url) {
  const headers = {
    "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    "accept": "*/*",
  };
  let res = await fetchAllowed(url, { headers });
  const ct = res.headers.get("content-type") || "";
  // Best-effort handling for Google Drive large-file confirmation page
  if (ct.includes("text/html") && /drive\.google\.com|drive\.usercontent\.google\.com/.test(url)) {
    const html = await res.text();
    const confirmMatch = html.match(/[?&]confirm=([0-9A-Za-z_]+)&/);
    const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/) || html.match(/name="id"\s+value="([a-zA-Z0-9_-]+)"/);
    const cookie = res.headers.get("set-cookie");
    if (confirmMatch?.[1] && idMatch?.[1]) {
      const confirmUrl = `https://drive.google.com/uc?export=download&confirm=${confirmMatch[1]}&id=${idMatch[1]}`;
      res = await fetchAllowed(confirmUrl, {
        headers: cookie ? { ...headers, cookie } : headers,
      });
      return res;
    }
    // Return as-is (likely an interstitial); caller will handle
    return new Response(html, { status: res.status, headers: res.headers });
  }
  return res;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const src = searchParams.get("src") || "";
  const title = searchParams.get("title") || "";

  if (!isAllowedSource(src)) {
    return NextResponse.json({ ok: false, error: { code: "INVALID_INPUT", message: "A valid e-next source is required." } }, { status: 400 });
  }

  try {
    const resolved = await resolveDownloadSource(src);
    const upstream = await fetchUpstream(resolved);
    if (!upstream.ok) {
      return NextResponse.json(
        { ok: false, error: { code: "UPSTREAM_ERROR", message: `Could not fetch material (upstream ${upstream.status}).` } },
        { status: 502 }
      );
    }

    const upstreamType = upstream.headers.get("content-type") || "application/octet-stream";
    // If we still got HTML, it's likely a viewer/interstitial page, not a downloadable file
    if (upstreamType.toLowerCase().includes("text/html")) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_DIRECT_FILE", message: "This material cannot be downloaded directly from Campus. Please use Open source." } },
        { status: 409 }
      );
    }

    const filename = buildAttachmentName(title, upstream.headers.get("content-disposition"), upstreamType, resolved);
    const headers = new Headers();
    headers.set("Content-Type", upstreamType);
    headers.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    const len = upstream.headers.get("content-length");
    if (len) headers.set("Content-Length", len);
    headers.set("Cache-Control", "private, max-age=0, no-store");
    headers.set("X-Content-Type-Options", "nosniff");

    return new Response(upstream.body, { status: 200, headers });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: { code: "DOWNLOAD_FAILED", message: "Failed to download material." } },
      { status: 502 }
    );
  }
}
