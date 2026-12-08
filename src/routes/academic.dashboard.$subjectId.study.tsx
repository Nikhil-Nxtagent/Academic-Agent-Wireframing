import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { TopicTree } from "@/components/academic/study/topic-tree";

export const Route = createFileRoute("/academic/dashboard/$subjectId/study")({
  component: StudyLayout,
});

function StudyLayout() {
  const { subjectId } = Route.useParams();
  const matches = useMatches();
  const activeTopicId = matches
    .map((m) => (m.params as { topicId?: string }).topicId)
    .filter((id): id is string => Boolean(id))
    .pop();
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Study</h2>
        <p className="text-xs text-muted-foreground">
          Pick a topic to read the material, practice, and ask the AI Tutor —
          all in one place.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-8rem)]">
          <TopicTree
            subjectId={subjectId}
            chapters={detail.chapters}
            activeTopicId={activeTopicId}
          />
        </div>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
