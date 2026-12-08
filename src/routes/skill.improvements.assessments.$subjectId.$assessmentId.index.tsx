import { createFileRoute } from "@tanstack/react-router";
import { AssessmentSummaryView } from "@/components/skill/improvements/assessment-summary";

export const Route = createFileRoute(
  "/skill/improvements/assessments/$subjectId/$assessmentId/",
)({
  component: Page,
});

function Page() {
  const { subjectId, assessmentId } = Route.useParams();
  return (
    <AssessmentSummaryView
      subjectId={subjectId}
      assessmentId={assessmentId}
      mode="assessments"
    />
  );
}
