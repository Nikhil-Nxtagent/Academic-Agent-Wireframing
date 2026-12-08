import { createFileRoute } from "@tanstack/react-router";
import { AssessmentsTopicPage } from "@/components/skill/improvements/assessments-topic-page";

export const Route = createFileRoute(
  "/skill/improvements/assessments/$subjectId/topic/$topicId/",
)({
  component: Page,
});

function Page() {
  const { subjectId, topicId } = Route.useParams();
  return <AssessmentsTopicPage subjectId={subjectId} topicId={topicId} />;
}
