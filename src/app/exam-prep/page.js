import { Badge, Card, Container, PageTitle } from "@/components/ui";
import { getFoundationStatus } from "@/services/system-status";

export const metadata = { title: "Exam Preparation" };

export default function ExamPrepPage() {
  const status = getFoundationStatus();
  const dbReady = status.boundaries.database.configured;
  const ai = status.boundaries.aiAdapter;

  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Module"
          title="Exam Preparation"
          description="Syllabus-bound planning with deterministic scheduling and progress/readiness. AI is limited to advisory/assistive roles and never the source of truth for verified metrics."
          actions={
            <>
              <Badge tone={dbReady ? "green" : "amber"}>{dbReady ? "DB configured" : "DB not configured"}</Badge>
              <Badge tone={ai.enabled && ai.configured ? "green" : "gray"}>{ai.enabled && ai.configured ? "AI configured" : "AI disabled/unconfigured"}</Badge>
            </>
          }
        />

        <section className="grid gap-4 lg:grid-cols-3">
          <Card title="Plan & schedule" description="Scheduling Engine (deterministic, session-scoped).">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Inputs: selected subjects/topics, exam dates, daily study hours, revision ratio.</li>
              <li>Outputs: versioned schedules and study/revision tasks; no AI or network calls.</li>
              <li>Recalculation driven by progress/exam-date/hours changes (deterministic rules).</li>
            </ul>
          </Card>

          <Card title="Progress & readiness" description="Progress Engine (deterministic, append-only events).">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Task completion/reopen/missed events with syllabus coverage tracking.</li>
              <li>Readiness computed against full canonical syllabus (selected coverage shown separately).</li>
              <li>Snapshots/components stored for explainability; no schedule mutation.</li>
            </ul>
          </Card>

          <Card title="Contextual assistant" description="Guarded, plan-scoped guidance (scaffolded).">
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
              <li>Server-only provider boundary; personal notes excluded from prompts.</li>
              <li>Uses deterministic plan/progress/verified signals as context.</li>
              <li>Advisory only: cannot alter verified stats, progress, or schedules.</li>
            </ul>
          </Card>
        </section>

        <Card title="Planned UI flow (next)" description="This page will become the end-to-end exam prep workspace.">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              "Onboarding/context: program, semester, subjects, exam dates, daily hours",
              "Generate and view deterministic study/revision schedule by day/topic",
              "Mark tasks complete/missed and trigger deterministic recalculation",
              "View readiness breakdown and ask plan-scoped assistant (when configured)",
            ].map((item) => (
              <div key={item} className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-sm text-gray-700">
                {item}
              </div>
            ))}
          </div>
        </Card>
      </Container>
    </main>
  );
}