import { Link } from "@tanstack/react-router";
import { FileText, Play } from "lucide-react";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type {
  PracticeDifficulty,
  PracticeItem,
} from "@/components/academic/subject-detail";
import { ScoreChip } from "@/components/academic/subject-shared";
import { useTutor } from "@/components/academic/tutor/tutor-provider";

type Props = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  items: PracticeItem[];
};

export function PracticePanel({
  subjectId,
  subjectName,
  chapterId,
  chapterName,
  topicId,
  topicName,
  items,
}: Props) {
  const { open, practiceSignal } = useTutor();
  const attempted = items.filter((p) => p.attemptedAt);
  const scores = attempted.map((p) => p.lastScore).filter((s) => s > 0);
  const avg = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;
  const best = scores.length ? Math.max(...scores) : 0;

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
        <div className="text-sm font-medium text-foreground">
          No practice sets available yet
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Ask the AI Tutor to build a custom practice test for this topic.
        </p>
        <button
          type="button"
          onClick={() =>
            open({
              mode: "practice",
              context: {
                subjectId,
                subjectName,
                chapterId,
                chapterName,
                topicId,
                topicName,
              },
            })
          }
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
        >
          <TutorIcon className="h-5 w-5" />
          Build a custom practice
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-3">
        <MiniKpi label="Sets" value={`${attempted.length}/${items.length}`} />
        <MiniKpi label="Avg" value={avg > 0 ? `${avg}%` : "—"} />
        <MiniKpi label="Best" value={best > 0 ? `${best}%` : "—"} />
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        {items.map((p) => (
          <PracticeCard
            key={p.id}
            item={p}
            subjectId={subjectId}
            onEngage={() =>
              practiceSignal({
                subjectId,
                subjectName,
                chapterId,
                chapterName,
                topicId,
                topicName,
              })
            }
          />
        ))}
      </div>
    </div>
  );
}

function PracticeCard({
  item,
  subjectId,
  onEngage,
}: {
  item: PracticeItem;
  subjectId: string;
  onEngage: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 transition-all hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">
            Practice set {item.setIndex}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span>{item.questionCount} questions</span>
            <DifficultyChip difficulty={item.difficulty} />
          </div>
        </div>
        <ScoreChip score={item.lastScore} />
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          {item.attemptedAt ? `Last: ${item.attemptedAt}` : "Not attempted"}
        </span>
        <div className="flex items-center gap-2">
          {item.attemptedAt && (
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/practice/$practiceId/result"
                params={{ subjectId, practiceId: item.id }}
              >
                <FileText className="h-3.5 w-3.5" />
                Report
              </Link>
            </Button>
          )}
          <Button asChild size="sm" className="gap-1.5" onClick={onEngage}>
            <Link
              to="/academic/dashboard/$subjectId/practice/$practiceId/take"
              params={{ subjectId, practiceId: item.id }}
            >
              <Play className="h-3.5 w-3.5" />
              {item.attemptedAt ? "Retry" : "Start"}
            </Link>
          </Button>
        </div>

      </div>
    </div>
  );
}

function DifficultyChip({ difficulty }: { difficulty: PracticeDifficulty }) {
  const cls =
    difficulty === "Easy"
      ? "text-emerald-700 bg-emerald-500/10"
      : difficulty === "Hard"
        ? "text-destructive bg-destructive/10"
        : "text-amber-700 bg-amber-500/10";
  return (
    <span className={cn("rounded-full px-2 py-0.5 font-medium", cls)}>
      {difficulty}
    </span>
  );
}

function MiniKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-lg font-bold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
