import { createFileRoute } from "@tanstack/react-router";
import { QuestionReview } from "@/components/skill/improvements/question-review";

export const Route = createFileRoute(
  "/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId/q/$qIndex",
)({
  component: Page,
});

function Page() {
  const { subjectId, topicId, assessmentId, qIndex } = Route.useParams();
  return (
    <QuestionReview
      subjectId={subjectId}
      topicId={topicId}
      assessmentId={assessmentId}
      qIndex={Number(qIndex) || 0}
      mode="assessments"
    />
  );
}
