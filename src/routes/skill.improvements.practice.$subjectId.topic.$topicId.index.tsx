import { createFileRoute } from "@tanstack/react-router";
import { PracticeTopicReport } from "@/components/skill/improvements/practice-topic-report";

export const Route = createFileRoute(
  "/skill/improvements/practice/$subjectId/topic/$topicId/",
)({
  component: Page,
});

function Page() {
  const { subjectId, topicId } = Route.useParams();
  return <PracticeTopicReport subjectId={subjectId} topicId={topicId} />;
}
