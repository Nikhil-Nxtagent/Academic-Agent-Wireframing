import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  GraduationCap,
  ListChecks,
  Play,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { useTutorOptional } from "@/components/academic/tutor/tutor-provider";
import { MaterialViewer } from "@/components/academic/study/material-viewer";
import type { LearningItem } from "@/components/academic/subject-detail";
import {
  buildNextSteps,
  type BuildNextStepsContext,
  type NextStep,
  type NextStepsAttempt,
} from "./next-steps";

const KIND_ICON = {
  lesson: BookOpen,
  material: Video,
  tutor: TutorIcon,
  skill: GraduationCap,
  test: ListChecks,
} as const;

function loadDone(storageKey: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}
function saveDone(storageKey: string, set: Set<string>) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify([...set]));
  } catch {
    /* noop */
  }
}
function loadOpen(storageKey: string): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}
function saveOpen(storageKey: string, open: boolean) {
  try {
    window.localStorage.setItem(storageKey, open ? "1" : "0");
  } catch {
    /* noop */
  }
}

function actionLabel(step: NextStep): string {
  if (step.kind === "test")
    return step.final ? "Start practice test" : "Open";
  if (step.kind === "lesson") return "Open lesson";
  if (step.kind === "tutor") return "Ask the Tutor";
  return "Open material";
}

function StepAction({
  step,
  compact,
  onRun,
  onNavigate,
}: {
  step: NextStep;
  compact?: boolean;
  onRun: (step: NextStep) => void;
  onNavigate?: () => void;
}) {
  const Icon = KIND_ICON[step.kind];
  const label = actionLabel(step);
  const iconCls = compact ? "h-3.5 w-3.5" : "h-4 w-4";

  if (step.to) {
    return (
      <Button asChild size="sm" variant={step.kind === "test" ? "default" : "secondary"} className="gap-1.5">
        <Link
          to={step.to}
          params={step.params}
          search={step.search}
          onClick={onNavigate}
        >
          {step.kind === "test" ? (
            <Play className={iconCls} />
          ) : (
            <Icon className={iconCls} />
          )}
          {label}
        </Link>
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      variant={step.kind === "tutor" ? "default" : "secondary"}
      className="gap-1.5"
      onClick={() => onRun(step)}
    >
      {step.kind === "tutor" ? (
        <TutorIcon className={iconCls} />
      ) : (
        <Icon className={iconCls} />
      )}
      {label}
    </Button>
  );
}

function stepsSummary(steps: NextStep[]): string {
  const totalMinutes = steps.reduce((n, s) => n + (s.minutes ?? 0), 0);
  return [
    `${steps.length} step${steps.length === 1 ? "" : "s"}`,
    totalMinutes ? `~${totalMinutes} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Reusable, self-contained step list. Manages its own completion state
 * (persisted per `storageKey`) and renders the material/tutor overlays.
 * Used both on the practice/assessment results page (wrapped in a
 * collapsible) and inside the Weak Topics dialog.
 */
export function NextStepsList({
  steps,
  ctx,
  storageKey,
  onNavigate,
}: {
  steps: NextStep[];
  ctx: BuildNextStepsContext;
  storageKey: string;
  /** Called after the student follows a route link (e.g. close a dialog). */
  onNavigate?: () => void;
}) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [openItem, setOpenItem] = useState<LearningItem | null>(null);
  const openTutor = useTutorOptional()?.open;

  useEffect(() => {
    setDone(loadDone(storageKey));
  }, [storageKey]);

  const toggleDone = (id: string) => {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveDone(storageKey, next);
      return next;
    });
  };

  const runStep = (step: NextStep) => {
    if (step.kind === "tutor" && step.tutorMode) {
      openTutor?.({
        mode: step.tutorMode,
        initialPrompt: step.tutorPrompt,
        autoSend: true,
        context: {
          subjectId: ctx.subjectId,
          subjectName: ctx.subjectName,
          chapterId: step.chapterId,
          chapterName: step.chapterName,
          topicId: step.topicId,
          topicName: step.topicName,
        },
      });
      onNavigate?.();
      toggleDone(step.id);
    } else if (step.kind === "material" && step.material) {
      setOpenItem(step.material);
      toggleDone(step.id);
    }
  };

  const completedCount = steps.filter((s) => done.has(s.id)).length;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <p className="text-[11px] text-muted-foreground">
          {stepsSummary(steps)}
        </p>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
          {completedCount}/{steps.length} done
        </span>
      </div>

      <ol className="space-y-1.5">
        {steps.map((step, idx) => {
          const Icon = KIND_ICON[step.kind];
          const isDone = done.has(step.id);
          const isLast = idx === steps.length - 1;
          const isFinal = step.kind === "test";
          const accent = isFinal
            ? "bg-primary text-primary-foreground"
            : step.kind === "skill"
              ? "bg-indigo-500/15 text-indigo-600"
              : step.kind === "tutor"
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground";

          return (
            <li key={step.id} className="relative pl-7">
              {!isLast && (
                <span
                  className="absolute left-[14px] top-7 h-[calc(100%-1rem)] w-px bg-border"
                  aria-hidden
                />
              )}
              <span
                className={cn(
                  "absolute left-0 top-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums",
                  isDone ? "bg-emerald-500 text-white" : accent,
                )}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>

              <div
                className={cn(
                  "flex flex-col gap-2 rounded-xl border p-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                  isFinal
                    ? "border-primary/30 bg-primary/[0.04]"
                    : isDone
                      ? "border-emerald-500/20 bg-emerald-500/[0.04]"
                      : "border-border hover:border-primary/30 hover:bg-muted/30",
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <h3
                      className={cn(
                        "truncate text-[13px] font-semibold text-foreground",
                        isDone && "text-muted-foreground line-through",
                      )}
                    >
                      {step.title}
                    </h3>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {step.topicName && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
                        {step.topicName}
                      </span>
                    )}
                    {step.bloomLevel && (
                      <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium capitalize text-indigo-600">
                        {step.bloomLevel}
                      </span>
                    )}
                    {step.minutes ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground tabular-nums">
                        <Clock className="h-2.5 w-2.5" />
                        {step.minutes}m
                      </span>
                    ) : null}
                    <p className="truncate text-[10px] text-muted-foreground">
                      {step.reason}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <StepAction
                    step={step}
                    compact
                    onRun={runStep}
                    onNavigate={onNavigate}
                  />
                  <button
                    type="button"
                    onClick={() => toggleDone(step.id)}
                    aria-label={isDone ? "Marked done" : "Mark done"}
                    title={isDone ? "Done" : "Mark done"}
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-full border transition-colors",
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <MaterialViewer
        item={openItem}
        subjectId={ctx.subjectId}
        subjectName={ctx.subjectName}
        topicName={openItem?.topicName}
        autoOpenTutor
        onClose={() => setOpenItem(null)}
        onPickMaterial={(item) => setOpenItem(item)}
      />
    </div>
  );
}

export function NextStepsPlan({
  attempt,
  ctx,
}: {
  attempt: NextStepsAttempt;
  ctx: BuildNextStepsContext;
}) {
  const steps = useMemo(() => buildNextSteps(attempt, ctx), [attempt, ctx]);
  const [open, setOpen] = useState(true);
  const openTutor = useTutorOptional()?.open;

  useEffect(() => {
    setOpen(loadOpen(`academic.nextsteps.open.${attempt.attemptId}`));
  }, [attempt.attemptId]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      saveOpen(`academic.nextsteps.open.${attempt.attemptId}`, next);
      return next;
    });
  };

  const firstStep = steps[0];
  const focusLabel = firstStep?.topicName ?? firstStep?.title;
  const weakTopicCount = new Set(
    steps
      .filter((s) => s.topicName && s.kind !== "test")
      .map((s) => s.topicId ?? s.topicName),
  ).size;
  const summary = [
    stepsSummary(steps),
    weakTopicCount
      ? `${weakTopicCount} weak topic${weakTopicCount === 1 ? "" : "s"}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rounded-2xl border border-border bg-card">
      <Collapsible open={open} onOpenChange={setOpen}>
        {/* Header — always visible */}
        <div className="flex items-center justify-between gap-3 p-4">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              onClick={toggleOpen}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <ListChecks className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  Your next steps
                </h2>
                <p className="truncate text-[11px] text-muted-foreground">
                  {summary || "A guided plan built from this attempt."}
                </p>
              </div>
            </button>
          </CollapsibleTrigger>
          <div className="flex shrink-0 items-center gap-1.5">
            <CollapsibleTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={toggleOpen}
              >
                {open ? "Minimize" : "Expand"}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform",
                    open ? "rotate-180" : "",
                  )}
                />
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>

        {/* Collapsed hint — keep it useful while hidden */}
        {!open && firstStep && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5">
            <p className="truncate text-[11px] text-muted-foreground">
              Focus next:{" "}
              <span className="font-medium text-foreground">{focusLabel}</span>
            </p>
            <StepAction
              step={firstStep}
              compact
              onRun={(s) => {
                if (s.kind === "tutor" && s.tutorMode) {
                  openTutor?.({
                    mode: s.tutorMode,
                    initialPrompt: s.tutorPrompt,
                    autoSend: true,
                    context: {
                      subjectId: ctx.subjectId,
                      subjectName: ctx.subjectName,
                      chapterId: s.chapterId,
                      chapterName: s.chapterName,
                      topicId: s.topicId,
                      topicName: s.topicName,
                    },
                  });
                }
              }}
            />
          </div>
        )}

        <CollapsibleContent>
          <div className="px-3 pb-4">
            <NextStepsList
              steps={steps}
              ctx={ctx}
              storageKey={`academic.nextsteps.done.${attempt.attemptId}`}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
