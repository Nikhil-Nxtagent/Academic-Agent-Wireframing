import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ListChecks } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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

export type WeakArea = {
  key: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  topicId: string;
  topicName: string;
  chapterId: string;
  chapterName: string;
  score: number;
};

/** Topics below the threshold across every subject currently in view. */
export function buildWeakAreas(
  details: AcademicSubjectDetail[],
  subjectIds: Set<string>,
  threshold = 45,
): WeakArea[] {
  const out: WeakArea[] = [];
  for (const d of details) {
    if (subjectIds.size > 0 && !subjectIds.has(d.subject.id)) continue;
    for (const c of d.chapters) {
      for (const t of c.topics) {
        if (t.score > 0 && t.score < threshold) {
          out.push({
            key: `${d.subject.id}::${t.id}`,
            subjectId: d.subject.id,
            subjectName: d.subject.name,
            subjectCode: d.subject.code,
            topicId: t.id,
            topicName: t.name,
            chapterId: c.id,
            chapterName: c.name,
            score: Math.round(t.score),
          });
        }
      }
    }
  }
  return out.sort((a, b) => a.score - b.score);
}

export function WeakAreasDialog({
  open,
  onOpenChange,
  areas,
  details,
  initialKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  areas: WeakArea[];
  details: AcademicSubjectDetail[];
  initialKey?: string | null;
}) {
  const overrides = useAcademicOverrides();
  const [selectedKey, setSelectedKey] = useState<string | null>(
    initialKey ?? areas[0]?.key ?? null,
  );

  useEffect(() => {
    if (open) setSelectedKey(initialKey ?? areas[0]?.key ?? null);
  }, [open, initialKey]);

  const selected = areas.find((a) => a.key === selectedKey) ?? areas[0] ?? null;

  const ctx: BuildNextStepsContext | null = useMemo(() => {
    if (!selected) return null;
    const d = details.find((x) => x.subject.id === selected.subjectId);
    if (!d) return null;
    return {
      subjectId: d.subject.id,
      subjectName: d.subject.name,
      chapters: d.chapters,
      learningItems: d.learningItems,
      hasLesson: (topicId: string) =>
        Boolean(overrides?.lessons?.[`${d.subject.id}::${topicId}`]) ||
        getLesson(d.subject.id, topicId) !== undefined,
    };
  }, [selected, details, overrides]);

  const steps = useMemo(
    () => (selected && ctx ? buildTopicNextSteps(selected, ctx) : []),
    [selected, ctx],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] w-[95vw] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base">Weakest areas</DialogTitle>
              <DialogDescription className="text-xs">
                {areas.length} topic{areas.length === 1 ? "" : "s"} below 45% across
                your subjects. Follow the plan for each — revise, reinforce, clear
                doubts, then prove it with practice.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {areas.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-10 text-sm text-muted-foreground">
            Nothing below 45% right now — keep going.
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[320px_1fr]">
            <aside className="min-h-0 overflow-y-auto border-b border-border lg:border-b-0 lg:border-r">
              <ul className="space-y-1.5 p-3">
                {areas.map((a) => {
                  const b = scoreBand(a.score);
                  const active = selected?.key === a.key;
                  return (
                    <li key={a.key}>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(a.key)}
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
                              {a.topicName}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {a.subjectCode} · {a.chapterName}
                            </div>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums",
                              b.cls,
                            )}
                          >
                            {a.score}%
                          </span>
                        </div>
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
                        {selected.subjectName} · {selected.chapterName}
                      </div>
                      <h3 className="mt-0.5 text-lg font-semibold text-foreground">
                        {selected.topicName}
                      </h3>
                    </div>
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium tabular-nums text-destructive">
                      Score {selected.score}%
                    </span>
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
                    {ctx && (
                      <NextStepsList
                        steps={steps}
                        ctx={ctx}
                        storageKey={`academic.weaksteps.done.${selected.subjectId}.${selected.topicId}`}
                        onNavigate={() => onOpenChange(false)}
                      />
                    )}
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
