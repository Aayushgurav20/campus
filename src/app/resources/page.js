import { Badge, Container, PageTitle } from "@/components/ui";
import { getFoundationStatus } from "@/services/system-status";
import { NotesClient } from "@/components/notes-client";
import { EnextMaterialsClient } from "@/components/enext-materials-client";

export const metadata = { title: "Resources" };

export default function ResourcesPage() {
  const status = getFoundationStatus();
  const dbReady = status.boundaries.database.configured;
  const notesReady = status.boundaries.notesStorage.enabled && status.boundaries.notesStorage.configured;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Resources"
          title="Study materials & notes"
          description="Browse e-next study materials and practicals for your subjects (view in-site with download/open option) and manage your own private session notes."
          actions={
            <>
              <Badge tone={dbReady ? "green" : "amber"}>{dbReady ? "Database ready" : "Database not configured"}</Badge>
              <Badge tone={notesReady ? "green" : "amber"}>{notesReady ? "Notes storage ready" : "Notes storage pending"}</Badge>
            </>
          }
        />

        <EnextMaterialsClient />
        <NotesClient />
      </Container>
    </main>
  );
}

