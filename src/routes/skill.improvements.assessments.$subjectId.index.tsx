import { createFileRoute } from "@tanstack/react-router";
import { SubjectSummary } from "@/components/skill/improvements/subject-summary";

export const Route = createFileRoute(
  "/skill/improvements/assessments/$subjectId/",
)({
  component: SubjectPage,
});

function SubjectPage() {
  const { subjectId } = Route.useParams();
  return <SubjectSummary subjectId={subjectId} mode="assessments" />;
}
