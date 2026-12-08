import { createFileRoute } from "@tanstack/react-router";
import { AssessmentSummaryView } from "@/components/skill/improvements/assessment-summary";

export const Route = createFileRoute(
  "/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId/",
)({
  component: Page,
});

function Page() {
  const { subjectId, topicId, assessmentId } = Route.useParams();
  return (
    <AssessmentSummaryView
      subjectId={subjectId}
      topicId={topicId}
      assessmentId={assessmentId}
      mode="practice"
      variant="simple"
    />
  );
}
