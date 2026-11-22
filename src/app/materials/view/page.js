import { Container, PageTitle, Card, Badge } from "@/components/ui";
import { MaterialViewer } from "@/components/material-viewer";

export const metadata = { title: "Study Material" };
export const instant = false;

function isAllowedSource(src) {
  try {
    const u = new URL(String(src || ""));
    return u.protocol === "https:" && (u.hostname === "e-next.in" || u.hostname.endsWith(".e-next.in"));
  } catch {
    return false;
  }
}

export default async function MaterialViewPage({ searchParams }) {
  const sp = await searchParams;
  const src = typeof sp?.src === "string" ? sp.src : "";
  const title = typeof sp?.title === "string" ? sp.title : "Study material";
  const allowed = isAllowedSource(src);

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="e-next study material"
          title={allowed ? title : "Material unavailable"}
          description={
            allowed
              ? "Viewing material inside Campus. Source and download options are provided below."
              : "This material link is missing or not allowed."
          }
          actions={allowed ? <Badge tone="teal">Source: e-next.in</Badge> : <Badge tone="amber">Invalid link</Badge>}
        />
        {allowed ? (
          <MaterialViewer src={src} title={title} />
        ) : (
          <Card title="Cannot display material" description="Only approved e-next material links can be viewed here.">
            <p className="text-sm font-semibold text-[var(--muted)]">Go back to the Resources page and open a material from the e-next list.</p>
          </Card>
        )}
      </Container>
    </main>
  );
}
