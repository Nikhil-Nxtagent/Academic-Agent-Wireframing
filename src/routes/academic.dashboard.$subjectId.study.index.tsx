import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";

export const Route = createFileRoute("/academic/dashboard/$subjectId/study/")({
  component: StudyIndex,
});

function StudyIndex() {
  const { subjectId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return null;

  // "Continue where you left off": most recent attempted practice item.
  const recent = [...detail.practiceItems]
    .filter((p) => p.attemptedAt)
    .sort((a, b) => (a.attemptedAt! < b.attemptedAt! ? 1 : -1))[0];

  const recentTopic = recent
    ? detail.chapters
        .flatMap((c) => c.topics.map((t) => ({ chapter: c, topic: t })))
        .find((x) => x.topic.id === recent.topicId)
    : undefined;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
          <BookOpen className="h-6 w-6" />
        </div>
        <div className="mt-3 text-sm font-semibold text-foreground">
          Pick a topic to begin
        </div>
        <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
          Each topic is its own study space — material, practice sets, and the
          AI Tutor, all pre-scoped to what you're working on.
        </p>
      </div>

      {recentTopic && (
        <Link
          to="/academic/dashboard/$subjectId/study/$topicId"
          params={{ subjectId, topicId: recentTopic.topic.id }}
          search={{ view: "practice" }}
          className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Continue where you left off
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold text-foreground">
              {recentTopic.topic.name}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {recentTopic.chapter.name} · last score {recent!.lastScore}%
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
      )}
    </div>
  );
}
