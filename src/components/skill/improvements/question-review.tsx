import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { findAssessment, getAssessmentQuestions } from "./mock-data";

export function QuestionReview({
  subjectId,
  topicId,
  assessmentId,
  qIndex,
  mode,
}: {
  subjectId: string;
  topicId?: string;
  assessmentId: string;
  qIndex: number;
  mode: "assessments" | "practice";
}) {
  const assessment = findAssessment(subjectId, assessmentId);
  const questions = getAssessmentQuestions(assessmentId);
  const q = questions[qIndex];
  if (!q) return <div className="text-sm text-muted-foreground">Question not found.</div>;

  const prevIdx = qIndex > 0 ? qIndex - 1 : null;
  const nextIdx = qIndex < questions.length - 1 ? qIndex + 1 : null;
  const useAssessmentTopic = mode === "assessments" && !!topicId;
  const useAssessmentFlat = mode === "assessments" && !topicId;
  const usePracticeTopic = mode === "practice" && !!topicId;
  const qPath = useAssessmentTopic
    ? "/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId/q/$qIndex"
    : useAssessmentFlat
      ? "/skill/improvements/assessments/$subjectId/$assessmentId/q/$qIndex"
      : usePracticeTopic
        ? "/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId/q/$qIndex"
        : "/skill/improvements/practice/$subjectId/$assessmentId/q/$qIndex";
  const summaryPath = useAssessmentTopic
    ? "/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId"
    : useAssessmentFlat
      ? "/skill/improvements/assessments/$subjectId/$assessmentId"
      : usePracticeTopic
        ? "/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId"
        : "/skill/improvements/practice/$subjectId/$assessmentId";
  const baseParams: Record<string, string> =
    useAssessmentTopic || usePracticeTopic
      ? { subjectId, topicId: topicId!, assessmentId }
      : { subjectId, assessmentId };

  return (
    <div className="space-y-6">
      {useAssessmentTopic ? (
        <Link
          to="/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId"
          params={{ subjectId, topicId: topicId!, assessmentId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to summary
        </Link>
      ) : useAssessmentFlat ? (
        <Link
          to="/skill/improvements/assessments/$subjectId/$assessmentId"
          params={{ subjectId, assessmentId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to summary
        </Link>
      ) : usePracticeTopic ? (
        <Link
          to="/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId"
          params={{ subjectId, topicId: topicId!, assessmentId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to summary
        </Link>
      ) : (
        <Link
          to="/skill/improvements/practice/$subjectId/$assessmentId"
          params={{ subjectId, assessmentId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to summary
        </Link>
      )}
      <header className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {assessment?.subject} · Round {assessment?.round}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-foreground">
              Question {qIndex + 1} of {questions.length}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <Pill>Topic: {q.subSkillTag}</Pill>
              <Pill>Difficulty: {q.difficulty}</Pill>
              <Pill>Bloom: {q.bloomLevel}</Pill>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <NavBtn to={summaryPath} params={baseParams} disabled={false} label="Summary" />
            <NavBtn
              to={qPath}
              params={{ ...baseParams, qIndex: String(prevIdx ?? 0) }}
              disabled={prevIdx === null}
              icon={<ArrowLeft className="h-4 w-4" />}
            />
            <NavBtn
              to={qPath}
              params={{ ...baseParams, qIndex: String(nextIdx ?? qIndex) }}
              disabled={nextIdx === null}
              icon={<ArrowRight className="h-4 w-4" />}
            />
          </div>
        </div>
      </header>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Question
        </div>
        <p className="mt-2 text-base leading-relaxed text-foreground">{q.text}</p>
      </div>

      <ResultCard
        knowledge={q.knowledgeScore}
        delivery={q.deliveryScore}
        relevancy={q.relevancyScore}
        termMatch={q.termMatchScore}
      />

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Your recording
        </div>
        {q.videoUrl ? (
          <video
            key={q.videoUrl}
            controls
            playsInline
            preload="metadata"
            className="mt-3 aspect-video w-full rounded-lg bg-black"
            src={q.videoUrl}
          />
        ) : (
          <div className="mt-3 flex aspect-video w-full items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">
            Recording unavailable
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Your transcript
          </div>
          <p className="mt-2 text-sm leading-relaxed text-foreground">{q.transcript}</p>
        </div>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-primary">
            Better answer
          </div>
          <p className="mt-2 text-sm leading-relaxed text-foreground">{q.modelAnswer}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="text-base font-semibold text-foreground">Coverage</div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              q.coverage.hit / q.coverage.total >= 0.66
                ? "text-emerald-600 bg-emerald-500/10"
                : q.coverage.hit / q.coverage.total >= 0.33
                  ? "text-amber-600 bg-amber-500/10"
                  : "text-destructive bg-destructive/10",
            )}
          >
            Hit {q.coverage.hit} of {q.coverage.total}
          </span>
        </div>
        <ul className="mt-3 space-y-1.5">
          {q.coverage.points.map((p, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              {p.hit ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-destructive" />
              )}
              <span className={cn(p.hit ? "text-foreground" : "text-muted-foreground")}>
                {p.label}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GapList
          title="Gaps"
          items={q.gaps.filter((g) => g.kind === "gap")}
          tone="amber"
        />
        <GapList
          title="Misconceptions"
          items={q.gaps.filter((g) => g.kind === "misconception")}
          tone="destructive"
        />
      </div>
    </div>
  );
}

function GapList({
  title,
  items,
  tone,
}: {
  title: string;
  items: { label: string; kind: "gap" | "misconception" }[];
  tone: "amber" | "destructive";
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-base font-semibold text-foreground">{title}</div>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">None detected.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((g, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-lg border border-border/60 bg-background/50 p-3"
            >
              <AlertCircle
                className={cn(
                  "h-4 w-4 shrink-0",
                  tone === "destructive" ? "text-destructive" : "text-amber-500",
                )}
              />
              <div className="text-sm text-foreground">{g.label}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ResultCard({
  knowledge,
  delivery,
  relevancy,
  termMatch,
}: {
  knowledge: number;
  delivery: number;
  relevancy: number;
  termMatch: number;
}) {
  const metrics = [
    { label: "Knowledge", value: knowledge },
    { label: "Delivery", value: delivery },
    { label: "Technical relevancy", value: relevancy },
    { label: "Technical term match", value: termMatch },
  ];
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Result
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <MetricTile key={m.label} label={m.label} value={m.value} />
        ))}
      </div>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: number }) {
  const tone =
    value >= 75
      ? { text: "text-emerald-600", bar: "bg-emerald-500" }
      : value >= 50
        ? { text: "text-amber-600", bar: "bg-amber-500" }
        : { text: "text-destructive", bar: "bg-destructive" };
  return (
    <div className="rounded-lg border border-border bg-background/50 p-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={cn("mt-1 text-2xl font-bold tabular-nums", tone.text)}>
        {value}
        <span className="ml-0.5 text-sm font-medium text-muted-foreground">%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", tone.bar)}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-muted-foreground">
      {children}
    </span>
  );
}

function NavBtn({
  to,
  params,
  disabled,
  icon,
  label,
}: {
  to: string;
  params: Record<string, string>;
  disabled: boolean;
  icon?: React.ReactNode;
  label?: string;
}) {
  const className = cn(
    "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors",
    disabled
      ? "cursor-not-allowed opacity-40"
      : "hover:border-primary/40 hover:text-primary",
  );
  if (disabled) {
    return (
      <span className={className}>
        {icon}
        {label}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Link to={to as any} params={params as any} className={className}>
      {icon}
      {label}
    </Link>
  );
}
