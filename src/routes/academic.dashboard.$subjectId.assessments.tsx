import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, useChildMatches } from "@tanstack/react-router";
import { Clock, FileText, Lock, Mic, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useContentAccess } from "@/components/academic/access/content-access";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { ScoreChip } from "@/components/academic/subject-shared";
import { useAcademicSubjectOverride } from "@/data/academic-bridge";
import type { OpsAssessment } from "@/data/mockStore";
import {
  assessmentKey,
  loadAssessmentAttempts,
} from "@/components/academic/assessment/assessment-attempt-store";
import { ensureAssessmentDemoAttempts, ensureVivaDemoAttempt } from "@/components/academic/assessment/demo-attempts";

export const Route = createFileRoute("/academic/dashboard/$subjectId/assessments")({
  validateSearch: (s: Record<string, unknown>): { focus?: string } => ({
    focus: typeof s.focus === "string" ? s.focus : undefined,
  }),
  component: AssessmentsTab,
});

/** Card for a configured (Ops-published) assessment — shared by the top section and chapter sections. */
function ConfiguredCard({
  a,
  subjectId,
  pulseId,
}: {
  a: OpsAssessment;
  subjectId: string;
  pulseId?: string;
}) {
  const attempts = loadAssessmentAttempts(assessmentKey(subjectId, a.id));
  const attempted = attempts.length > 0;
  const last = attempts[attempts.length - 1];

  return (
    <div
      id={`assessment-${a.id}`}
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-3 transition-all sm:flex-row sm:items-center sm:justify-between",
        a.viva
          ? "border-violet-300/70 bg-gradient-to-r from-violet-500/[0.07] via-fuchsia-500/[0.05] to-transparent shadow-[0_1px_8px_-2px_rgba(139,92,246,0.25)]"
          : "border-border/60 bg-background/60",
        pulseId === a.id &&
          "ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {a.viva ? (
            <Mic className="h-4 w-4 text-violet-600" />
          ) : (
            <FileText className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="truncate text-sm font-medium text-foreground">
            {a.title}
          </span>
          {a.viva && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
              <Mic className="h-3 w-3" /> Viva voce
            </span>
          )}
          {a.adaptive && (
            <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
              Adaptive
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span>{a.questionCount ?? a.questionIds?.length ?? a.customQuestions?.length ?? "—"} questions</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {a.durationMinutes} min
          </span>
          {a.passMark ? <span>Pass {a.passMark}%</span> : null}
          {last ? (
            <>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-semibold",
                  last.score >= 75
                    ? "bg-emerald-500/15 text-emerald-700"
                    : last.score >= 50
                      ? "bg-amber-500/15 text-amber-700"
                      : "bg-rose-500/15 text-rose-700",
                )}
              >
                {Math.round(last.score)}%
              </span>
              <span>
                {attempts.length} attempt{attempts.length === 1 ? "" : "s"} · last{" "}
                {new Date(last.submittedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            </>
          ) : (
            <span>Not attempted</span>
          )}
        </div>

      </div>
      <div className="flex flex-wrap items-center gap-2">
        {attempted && (
          <Button asChild size="sm" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId/assessments/$assessmentId/result"
              params={{ subjectId, assessmentId: a.id }}
              search={{ attempt: undefined }}
            >
              <FileText className="h-3.5 w-3.5" />
              View report
            </Link>
          </Button>
        )}
        <Button asChild size="sm" variant="secondary" className="gap-1.5">
          <Link
            to="/academic/dashboard/$subjectId/assessments/$assessmentId/take"
            params={{ subjectId, assessmentId: a.id }}
          >
            <Play className="h-3.5 w-3.5" />
            {attempted ? "Retake" : "Start"}
          </Link>
        </Button>
      </div>
    </div>
  );
}

function AssessmentsTab() {
  const childMatches = useChildMatches();
  const { subjectId } = Route.useParams();
  const { focus } = Route.useSearch();
  const detail = getAcademicSubjectDetail(subjectId);
  const access = useContentAccess(subjectId);
  const override = useAcademicSubjectOverride(subjectId);
  const configuredAssessments = override?.assessments ?? [];

  const [pulseId, setPulseId] = useState<string | undefined>(undefined);
  const [seedTick, setSeedTick] = useState(0);
  void seedTick;

  // Seed the completed "Sample Report" viva attempt once per browser.
  useEffect(() => {
    if (ensureVivaDemoAttempt(subjectId, override)) setSeedTick((t) => t + 1);
  }, [subjectId, override]);

  // Seed the demo attempt history for the pre-taken Foundations assessments so
  // their cards show a score and their reports open fully populated.
  useEffect(() => {
    if (!detail) return;
    if (ensureAssessmentDemoAttempts(detail, override)) setSeedTick((t) => t + 1);
  }, [detail, override]);

  useEffect(() => {
    if (!focus) return;
    setPulseId(focus);
    const tScroll = setTimeout(() => {
      document
        .getElementById(`assessment-${focus}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    const tPulse = setTimeout(() => setPulseId(undefined), 2400);
    return () => {
      clearTimeout(tScroll);
      clearTimeout(tPulse);
    };
  }, [focus]);

  if (childMatches.length > 0) return <Outlet />;
  if (!detail) return null;

  /** Ops chapter id → chapter name, for placing configured assessments under their chapter. */
  const chapterNameById = new Map(
    (override?.chapters ?? []).map((c) => [c.id, c.name] as const),
  );
  const configuredForChapter = (chapterName: string) =>
    configuredAssessments.filter((a) =>
      (a.chapterIds ?? []).some((id) => chapterNameById.get(id) === chapterName),
    );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Assessments</h2>
        <p className="text-xs text-muted-foreground">
          Chapter-level assessments. Track scores and retake when needed.
        </p>
      </div>


      <div className="space-y-5">
        {detail.chapters.map((c) => {
          const items = detail.assessmentItems.filter((a) => a.chapterId === c.id);
          const configuredHere = configuredForChapter(c.name);
          const gate = access.gateAssessments ? access.chapter(c.id) : { open: true as const };
          if (!gate.open) {
            return (
              <section
                key={c.id}
                className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium text-foreground/70">{c.name}</span>
                <span className="shrink-0 text-xs">{"reason" in gate ? gate.reason : ""}</span>
              </section>
            );
          }
          return (
            <section
              key={c.id}
              className="rounded-xl border border-border bg-card p-4 space-y-3"
            >
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{c.name}</h3>
                  <p className="text-[11px] text-muted-foreground">{c.description}</p>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {items.length + configuredHere.length} assessment
                  {items.length + configuredHere.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="space-y-2">
                {configuredHere.map((a) => (
                  <ConfiguredCard
                    key={a.id}
                    a={a}
                    subjectId={subjectId}
                    pulseId={pulseId}
                  />
                ))}
                {items.map((a) => (
                  <div
                    key={a.id}
                    id={`assessment-${a.id}`}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border border-border/60 bg-background/40 p-3 transition-all sm:flex-row sm:items-center sm:justify-between",
                      pulseId === a.id &&
                        "ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate text-sm font-medium text-foreground">
                          {a.title}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                        <span>{a.questionCount} questions</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {a.durationMin} min
                        </span>
                        <span>{a.attemptedAt ? `Last: ${a.attemptedAt}` : "Not attempted"}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ScoreChip score={a.lastScore} />
                      {a.attemptedAt && (
                        <Button asChild size="sm" className="gap-1.5">
                          <Link
                            to="/academic/dashboard/$subjectId/assessments/$assessmentId/result"
                            params={{ subjectId, assessmentId: a.id }}
                            search={{ attempt: undefined }}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View report
                          </Link>
                        </Button>
                      )}
                      <Button asChild size="sm" variant="secondary" className="gap-1.5">
                        <Link
                          to="/academic/dashboard/$subjectId/assessments/$assessmentId/take"
                          params={{ subjectId, assessmentId: a.id }}
                        >
                          <Play className="h-3.5 w-3.5" />
                          {a.attemptedAt ? "Retake" : "Start"}
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
