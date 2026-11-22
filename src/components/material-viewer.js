"use client";

import { useMemo, useState } from "react";
import { Card, Badge } from "@/components/ui";

export function MaterialViewer({ src, title }) {
  const [embedError, setEmbedError] = useState(false);

  const viewSrc = useMemo(() => src, [src]);
  const downloadHref = useMemo(
    () => `/api/materials/download?src=${encodeURIComponent(src || "")}&title=${encodeURIComponent(title || "material")}`,
    [src, title]
  );

  return (
    <div className="space-y-4">
      <Card
        title="Viewer"
        description="If the preview does not load (some sources block embedding), use Download or Open source."
        actions={
          <div className="flex flex-wrap gap-2">
            <a
              href={downloadHref}
              className="retro-btn inline-flex items-center rounded-xl bg-[var(--pipe)] px-4 py-2 text-sm font-extrabold text-white"
            >
              Download
            </a>
            <a
              href={viewSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="retro-btn inline-flex items-center rounded-xl bg-[var(--surface)] px-4 py-2 text-sm font-extrabold text-[var(--foreground)] hover:bg-white"
            >
              Open source
            </a>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--muted)]">
            <Badge tone="gray">In-site viewer</Badge>
            <span className="break-all">Source: {viewSrc}</span>
          </div>
          {!embedError ? (
            <div className="overflow-hidden rounded-xl border-[3px] border-[var(--border)] bg-[var(--surface-muted)]">
              <iframe
                title={title || "Study material"}
                src={viewSrc}
                className="h-[75vh] w-full bg-white"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                onError={() => setEmbedError(true)}
              />
            </div>
          ) : (
            <div className="rounded-xl border-[3px] border-[var(--border)] bg-[var(--coin-soft)] p-4 text-sm font-semibold text-[var(--foreground)] shadow-[3px_3px_0_var(--border)]">
              Preview could not be embedded in the page. Please use <strong>Download</strong> or <strong>Open source</strong> to access this material.
            </div>
          )}
          <p className="text-xs leading-5 font-semibold text-[var(--muted)]">
            Materials are discovered from e-next.in (source-backed). Campus provides in-site viewing and a same-origin download option when the source file can be fetched directly; availability/content remains managed by the original source.
          </p>
        </div>
      </Card>
    </div>
  );
}
