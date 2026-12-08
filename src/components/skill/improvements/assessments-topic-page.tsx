import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getTopicAssessmentEntry } from "./mock-data";
import type { Assessment } from "../mock-data";

const STATUS = {
  completed: { label: "Completed", cls: "text-emerald-600 bg-emerald-500/10", Icon: CheckCircle2 },
  ongoing: { label: "Ongoing", cls: "text-amber-600 bg-amber-500/10", Icon: Clock },
  upcoming: { label: "Upcoming", cls: "text-primary bg-primary/10", Icon: CalendarDays },
  missed: { label: "Missed", cls: "text-destructive bg-destructive/10", Icon: AlertTriangle },
} as const;

export function AssessmentsTopicPage({
  subjectId,
  topicId,
}: {
  subjectId: string;
  topicId: string;
}) {
  const entry = getTopicAssessmentEntry(subjectId, topicId);
  if (!entry) {
    return <div className="text-sm text-muted-foreground">Topic not found.</div>;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/skill/improvements/assessments/$subjectId"
        params={{ subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to subject
      </Link>

      <header
        className="relative overflow-hidden rounded-2xl p-8 text-primary-foreground shadow-[var(--shadow-glow)]"
        style={{ background: "var(--gradient-primary)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 80% at 0% 0%, color-mix(in oklch, white 18%, transparent) 0%, transparent 55%)",
          }}
        />
        <div className="relative z-10">
          <div className="text-xs uppercase tracking-wider text-primary-foreground/80">
            {entry.chapterName}
          </div>
          <h1 className="mt-1 text-2xl font-bold">{entry.topicName}</h1>
          <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">
            Assessments tagged to this topic. Open any attempt to see the summary and
            question-by-question review.
          </p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Assessments" value={`${entry.completed}/${entry.total}`} />
        <Kpi label="Avg score" value={entry.avgScore ? `${entry.avgScore}%` : "—"} />
        <Kpi label="Best score" value={entry.bestScore ? `${entry.bestScore}%` : "—"} />
        <Kpi label="Last attempt" value={entry.lastAttempt} />
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Assessments for this topic</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {entry.assessments.map((a) => (
            <AssessmentCard
              key={a.id}
              assessment={a}
              subjectId={subjectId}
              topicId={topicId}
              topicName={entry.topicName}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function AssessmentCard({
  assessment,
  subjectId,
  topicId,
  topicName,
}: {
  assessment: Assessment;
  subjectId: string;
  topicId: string;
  topicName: string;
}) {
  const meta = STATUS[assessment.status];
  const isOpen = assessment.status === "completed";
  const description = `Round ${assessment.round} assessment focused on ${topicName}. Mix of recall, application, and analysis questions.`;
  const inner = (
    <div
      className={cn(
        "group flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all",
        isOpen
          ? "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          : "opacity-80",
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-foreground">
            {assessment.subject} — {topicName}: Round {assessment.round}
          </div>
          <div className="text-[11px] text-muted-foreground">{assessment.subject}</div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
            meta.cls,
          )}
        >
          <meta.Icon className="h-3 w-3" />
          {meta.label}
        </span>
      </div>
      <span className="line-clamp-2 block text-xs text-muted-foreground">
        {description}
      </span>
      {isOpen && assessment.scorePct != null ? (
        <div className="mt-auto flex items-baseline gap-2">
          <span className="text-2xl font-bold tabular-nums text-foreground">
            {assessment.scorePct}%
          </span>
          <span className="text-[11px] text-muted-foreground">score</span>
        </div>
      ) : (
        <div className="mt-auto text-[11px] text-muted-foreground">
          Due: {assessment.deadline}
        </div>
      )}
      {isOpen && (
        <div className="flex items-center justify-end gap-1 text-xs font-medium text-primary">
          Open report
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </div>
      )}
    </div>
  );

  if (!isOpen) return <div>{inner}</div>;
  return (
    <Link
      to="/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId"
      params={{ subjectId, topicId, assessmentId: assessment.id }}
      className="block"
    >
      {inner}
    </Link>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</div>
    </div>
  );
}
