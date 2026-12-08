import { createFileRoute } from "@tanstack/react-router";
import { PracticeSubjectSummary } from "@/components/skill/improvements/practice-subject-summary";

export const Route = createFileRoute(
  "/skill/improvements/practice/$subjectId/",
)({
  component: SubjectPage,
});

function SubjectPage() {
  const { subjectId } = Route.useParams();
  return <PracticeSubjectSummary subjectId={subjectId} />;
}
