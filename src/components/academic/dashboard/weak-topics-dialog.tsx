import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ListChecks,
  Sparkles,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { scoreBand } from "@/components/academic/subject-shared";
import { getLesson } from "@/components/academic/study/lessons";
import { useAcademicOverrides } from "@/data/academic-bridge";
import type { AcademicSubjectDetail } from "@/components/academic/subject-detail";
import {
  buildTopicNextSteps,
  type BuildNextStepsContext,
} from "@/components/academic/practice/next-steps";
import { NextStepsList } from "@/components/academic/practice/next-steps-plan";

type WeakRow = {
  topicId: string;
  topicName: string;
  chapterId: string;
  chapterName: string;
  score: number;
  wrongSets: { difficulty: string; score: number }[];
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjectId: string;
  detail: AcademicSubjectDetail;
};

export function WeakTopicsDialog({ open, onOpenChange, subjectId, detail }: Props) {
  const overrides = useAcademicOverrides();

  const rows = useMemo<WeakRow[]>(() => {
    const out: WeakRow[] = [];
    for (const c of detail.chapters) {
      for (const t of c.topics) {
        if (t.score > 0 && t.score < 45) {
          const wrongSets = detail.practiceItems
            .filter((p) => p.topicId === t.id && p.attemptedAt && p.lastScore < 45)
            .map((p) => ({ difficulty: p.difficulty, score: p.lastScore }));
          out.push({
            topicId: t.id,
            topicName: t.name,
            chapterId: c.id,
            chapterName: c.name,
            score: t.score,
            wrongSets,
          });
        }
      }
    }
    return out.sort((a, b) => a.score - b.score);
  }, [detail]);

  const [selectedId, setSelectedId] = useState<string | null>(
    rows[0]?.topicId ?? null,
  );
  const selected =
    rows.find((r) => r.topicId === selectedId) ?? rows[0] ?? null;

  const ctx: BuildNextStepsContext = useMemo(
    () => ({
      subjectId,
      subjectName: detail.subject.name,
      chapters: detail.chapters,
      learningItems: detail.learningItems,
      hasLesson: (topicId: string) =>
        Boolean(overrides?.lessons?.[`${subjectId}::${topicId}`]) ||
        getLesson(subjectId, topicId) !== undefined,
    }),
    [subjectId, detail, overrides],
  );

  const steps = useMemo(
    () => (selected ? buildTopicNextSteps(selected, ctx) : []),
    [selected, ctx],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[95vw] h-[90vh] p-0 gap-0 overflow-hidden flex flex-col">
        <DialogHeader className="border-b border-border px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base">
                Weak topics · {detail.subject.name}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {rows.length} topic{rows.length === 1 ? "" : "s"} below 45%.
                Follow the step-by-step plan for each — revise, reinforce, clear
                doubts, then prove it with practice. Cross 45% and a topic clears.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500/10 text-emerald-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="text-sm font-semibold text-foreground">All clear</div>
            <div className="text-xs text-muted-foreground">
              No weak topics detected. Keep going!
            </div>
          </div>
        ) : (
          <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-[320px_1fr]">
            <aside className="min-h-0 overflow-y-auto border-b border-border lg:border-b-0 lg:border-r">
              <ul className="p-3 space-y-1.5">
                {rows.map((r) => {
                  const b = scoreBand(r.score);
                  const active = selected?.topicId === r.topicId;
                  return (
                    <li key={r.topicId}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(r.topicId)}
                        className={cn(
                          "w-full rounded-lg border p-3 text-left transition-all",
                          active
                            ? "border-primary/50 bg-primary/5 shadow-sm"
                            : "border-border bg-background hover:border-primary/30 hover:bg-muted/40",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-foreground">
                              {r.topicName}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {r.chapterName}
                            </div>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums",
                              b.cls,
                            )}
                          >
                            {r.score}%
                          </span>
                        </div>
                        {r.wrongSets.length > 0 && (
                          <div className="mt-1.5 text-[10px] text-muted-foreground">
                            {r.wrongSets.length} weak practice set
                            {r.wrongSets.length === 1 ? "" : "s"}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            <section className="min-h-0 overflow-y-auto p-6">
              {selected && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {selected.chapterName}
                      </div>
                      <h3 className="mt-0.5 text-lg font-semibold text-foreground">
                        {selected.topicName}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-medium text-destructive tabular-nums">
                        Score {selected.score}%
                      </span>
                      {selected.wrongSets.length > 0 && (
                        <span className="text-muted-foreground">
                          {selected.wrongSets.length} recent attempt
                          {selected.wrongSets.length === 1 ? "" : "s"} below 45%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-3">
                    <div className="mb-2 flex items-center gap-2 px-1">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary">
                        <ListChecks className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          Your next steps
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          A guided plan to clear this topic.
                        </div>
                      </div>
                    </div>
                    <NextStepsList
                      steps={steps}
                      ctx={ctx}
                      storageKey={`academic.weaksteps.done.${subjectId}.${selected.topicId}`}
                      onNavigate={() => onOpenChange(false)}
                    />
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
