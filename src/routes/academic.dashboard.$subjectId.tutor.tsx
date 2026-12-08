import { createFileRoute } from "@tanstack/react-router";
import { Sparkles, MessageSquare, BookOpen, ListChecks, Route as RouteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import type { TutorMode } from "@/components/academic/tutor/mock-tutor";

export const Route = createFileRoute("/academic/dashboard/$subjectId/tutor")({
  component: TutorTab,
});

const MODE_CARDS: {
  mode: TutorMode;
  title: string;
  desc: string;
  Icon: typeof MessageSquare;
}[] = [
  {
    mode: "learn",
    title: "Explain a concept",
    desc: "Get an intuitive, layered breakdown of any chapter or topic.",
    Icon: BookOpen,
  },
  {
    mode: "doubt",
    title: "Clear a doubt",
    desc: "Paste your question or confusion — I'll walk through the reasoning.",
    Icon: MessageSquare,
  },
  {
    mode: "practice",
    title: "Custom practice",
    desc: "AI auto-builds a test from your context; one click to launch.",
    Icon: ListChecks,
  },
  {
    mode: "walkthrough",
    title: "Walk me through",
    desc: "A guided session using this chapter's learning resources.",
    Icon: RouteIcon,
  },
];

function TutorTab() {
  const { subjectId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  const { open } = useTutor();

  if (!detail) return null;


  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-foreground">AI Tutor</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Your always-on study companion for{" "}
          <span className="font-medium text-foreground">{detail.subject.name}</span>.
          Pick how you want to learn, or jump into any chapter below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {MODE_CARDS.map((c) => (
          <button
            key={c.mode}
            onClick={() =>
              open({
                mode: c.mode,
                context: {
                  subjectId,
                  subjectName: detail.subject.name,
                },
              })
            }
            className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <c.Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">
                {c.title}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {c.desc}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div>
        <div className="text-sm font-semibold text-foreground">
          Ask about a specific chapter
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Opens the tutor pre-scoped to that chapter so context is already loaded.
        </p>
        <div className="mt-3 space-y-2">
          {detail.chapters.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">
                  {c.name}
                </div>
                <div className="line-clamp-1 text-[11px] text-muted-foreground">
                  {c.description}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  open({
                    mode: "learn",
                    context: {
                      subjectId,
                      subjectName: detail.subject.name,
                      chapterId: c.id,
                      chapterName: c.name,
                    },
                  })
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask Tutor
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
