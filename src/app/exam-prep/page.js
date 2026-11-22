import { Container, PageTitle } from "@/components/ui";
import { ExamPrepClient } from "@/components/exam-prep-client";

export const metadata = { title: "Exam Preparation" };

export default function ExamPrepPage() {
  return (
    <main>
      <Container className="space-y-6">
        <PageTitle
          eyebrow="Exam preparation"
          title="Plan your studies"
          description="Pick your subjects, set exam dates and daily study time, then generate a study schedule and track your progress."
        />
        <ExamPrepClient />
      </Container>
    </main>
  );
}