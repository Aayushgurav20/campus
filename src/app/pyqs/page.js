import { Badge, Container, PageTitle } from "@/components/ui";
import { getFoundationStatus } from "@/services/system-status";
import { EnextPyqsClient } from "@/components/enext-pyqs-client";

export const metadata = { title: "PYQs" };

export default function PyqsPage() {
  const status = getFoundationStatus();
  const dbReady = status.boundaries.database.configured;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Question Papers"
          title="Previous year question papers (PYQs)"
          description="Browse e-next previous year question papers by course, semester, and subject. View papers inside Campus or download/open from the source (link-only, source-backed)."
          actions={
            <Badge tone={dbReady ? "green" : "amber"}>{dbReady ? "Database ready" : "Database not configured"}</Badge>
          }
        />

        <EnextPyqsClient />
      </Container>
    </main>
  );
}
