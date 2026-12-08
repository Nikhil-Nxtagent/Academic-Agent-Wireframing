import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS } from "../mock-data";
import type { Assessment } from "../mock-data";
import {
  getAssessmentsByTopic,
  getSubjectAssessments,
  type TopicAssessmentEntry,
} from "./mock-data";
import { SubjectBloomRadar } from "./subject-bloom-radar";
import subjectIcon from "@/assets/subject-header-icon.png";

const STATUS = {
  completed: { label: "Completed", cls: "text-emerald-600 bg-emerald-500/10", Icon: CheckCircle2 },
  ongoing: { label: "Ongoing", cls: "text-amber-600 bg-amber-500/10", Icon: Clock },
  upcoming: { label: "Upcoming", cls: "text-primary bg-primary/10", Icon: CalendarDays },
  missed: { label: "Missed", cls: "text-destructive bg-destructive/10", Icon: AlertTriangle },
} as const;

export function SubjectSummary({
  subjectId,
  mode,
}: {
  subjectId: string;
  mode: "assessments" | "practice";
}) {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  if (!subject) return <div className="text-sm text-muted-foreground">Subject not found.</div>;

  const topicEntries = getAssessmentsByTopic(subjectId);
  const totalAssessments = topicEntries.reduce((s, e) => s + e.total, 0);
  const completedAssessments = topicEntries.reduce((s, e) => s + e.completed, 0);
  const scoredEntries = topicEntries.filter((e) => e.avgScore > 0);
  const avgScore = scoredEntries.length
    ? Math.round(
        scoredEntries.reduce((s, e) => s + e.avgScore, 0) / scoredEntries.length,
      )
    : 0;
  const lastAttempt = topicEntries
    .map((e) => e.lastAttempt)
    .find((d) => d && d !== "—") ?? "—";

  return (
    <div className="space-y-6">
      <Link
        to={
          mode === "assessments"
            ? "/skill/improvements/assessments"
            : "/skill/improvements/practice"
        }
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to subjects
      </Link>

      <header
        className="relative rounded-2xl text-primary-foreground shadow-[var(--shadow-glow)]"
        style={{ background: "var(--gradient-primary)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
          style={{
            background:
              "radial-gradient(120% 80% at 0% 0%, color-mix(in oklch, white 18%, transparent) 0%, transparent 55%)",
          }}
        />
        <div className="relative z-10 min-h-[200px] p-8 py-10 pr-8 md:pr-56 lg:py-12 lg:pr-64">
          <h1 className="text-2xl font-bold">{subject.name}</h1>
          <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">
            {subject.description}
          </p>
        </div>
        <img
          src={subjectIcon}
          alt=""
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-10 hidden h-64 w-64 select-none drop-shadow-2xl md:block lg:-right-10 lg:-top-14 lg:h-80 lg:w-80"
        />
      </header>



      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {mode === "assessments" ? (
          <Kpi label="Rounds" value={String(getSubjectAssessments(subjectId).length)} />
        ) : (
          <Kpi label="Topics" value={String(topicEntries.length)} />
        )}
        <Kpi
          label="Assessments"
          value={`${completedAssessments}/${totalAssessments}`}
        />
        <Kpi label="Avg score" value={avgScore ? `${avgScore}%` : "—"} />
        <Kpi label="Last attempt" value={lastAttempt} />
      </div>

      <SubjectBloomRadar subjectId={subjectId} />

      {mode === "assessments" ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Assessment rounds</h2>
          <p className="text-xs text-muted-foreground">
            Open any round to see the summary and question-by-question review.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {getSubjectAssessments(subjectId).map((a) => (
              <AssessmentRoundCard key={a.id} assessment={a} subjectId={subjectId} />
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Topics</h2>
          <p className="text-xs text-muted-foreground">
            Open a topic to see the assessments tagged to it.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {topicEntries.map((e) => (
              <TopicCard key={e.topicId} entry={e} subjectId={subjectId} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function AssessmentRoundCard({
  assessment,
  subjectId,
}: {
  assessment: Assessment;
  subjectId: string;
}) {
  const meta = STATUS[assessment.status];
  const isOpen = assessment.status === "completed";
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
            {assessment.subject}: Round {assessment.round}
          </div>
          <div className="text-[11px] text-muted-foreground">{assessment.durationLabel}</div>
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
        {assessment.description}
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
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      )}
    </div>
  );
  if (!isOpen) return inner;
  return (
    <Link
      to="/skill/improvements/assessments/$subjectId/$assessmentId"
      params={{ subjectId, assessmentId: assessment.id }}
    >
      {inner}
    </Link>
  );
}

function TopicCard({
  entry,
  subjectId,
}: {
  entry: TopicAssessmentEntry;
  subjectId: string;
}) {
  const b = scoreBand(entry.avgScore);
  return (
    <Link
      to="/skill/improvements/assessments/$subjectId/topic/$topicId"
      params={{ subjectId, topicId: entry.topicId }}
      className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">
              {entry.topicName}
            </div>
            <div className="text-[11px] text-muted-foreground">{entry.chapterName}</div>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Avg score
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {entry.avgScore || "—"}
              {entry.avgScore ? "%" : ""}
            </span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                b.cls,
              )}
            >
              {b.label}
            </span>
          </div>
        </div>
        <div className="text-right text-[11px] text-muted-foreground">
          <div>
            {entry.completed}/{entry.total} attempted
          </div>
          <div>Best {entry.bestScore ? `${entry.bestScore}%` : "—"}</div>
        </div>
      </div>
    </Link>
  );
}

function scoreBand(n: number) {
  if (n >= 70) return { label: "Strong", cls: "text-emerald-600 bg-emerald-500/10" };
  if (n >= 45) return { label: "Developing", cls: "text-amber-600 bg-amber-500/10" };
  if (n > 0) return { label: "Needs work", cls: "text-destructive bg-destructive/10" };
  return { label: "No data", cls: "text-muted-foreground bg-muted" };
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
