import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleSlash,
  Clock,
  Minus,
  Repeat,
  Sparkles,
  Target,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { QuestionMedia } from "./question-media";
import { OptionList } from "./practice-player";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isCorrect, type PracticeAttempt } from "./attempt-store";
import { masteryReport, type AdaptiveReport } from "./adaptive-engine";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { useAcademicOverrides } from "@/data/academic-bridge";
import { getLesson } from "@/components/academic/study/lessons";
import { NextStepsPlan } from "./next-steps-plan";
import {
  BloomPerformanceSteps,
  TopicPerformanceDonut,
  weakestPerformance,
  type PerformanceRow,
} from "../results/performance-visuals";
import {
  fromPracticeAttempt,
  type BuildNextStepsContext,
} from "./next-steps";

const BLOOM_ORDER = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
];

type Row = PerformanceRow;
type Filter = "all" | "incorrect" | "skipped";

export function PracticeResult({
  attempt,
  attempts = [],
  onSelectAttempt,
}: {
  attempt: PracticeAttempt;
  attempts?: PracticeAttempt[];
  onSelectAttempt?: (attemptId: string) => void;
}) {
  const [selected, setSelected] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");

  const status = useMemo(
    () =>
      attempt.questions.map((q) => {
        const given = attempt.answers[q.id] ?? [];
        if (given.length === 0) return "skipped" as const;
        return isCorrect(q, given) ? ("correct" as const) : ("incorrect" as const);
      }),
    [attempt],
  );

  const visible = useMemo(
    () =>
      attempt.questions
        .map((_, i) => i)
        .filter((i) =>
          filter === "all"
            ? true
            : filter === "incorrect"
              ? status[i] === "incorrect"
              : status[i] === "skipped",
        ),
    [attempt.questions, filter, status],
  );

  useEffect(() => {
    if (visible.length && !visible.includes(selected)) setSelected(visible[0]);
  }, [visible, selected]);

  const byTopic = useMemo(() => group(attempt, (q) => q.topicName), [attempt]);
  const byBloom = useMemo(() => {
    const rows = group(attempt, (q) => q.bloomLevel);
    return rows.sort(
      (a, b) =>
        BLOOM_ORDER.indexOf(a.label.toLowerCase()) -
        BLOOM_ORDER.indexOf(b.label.toLowerCase()),
    );
  }, [attempt]);

  const adaptiveReport = useMemo<AdaptiveReport | null>(
    () =>
      attempt.adaptive
        ? masteryReport(attempt.adaptive, attempt.questions, attempt.answers)
        : null,
    [attempt],
  );

  // Resolve Study material / lesson bindings so the next-steps plan can deep
  // link to the exact authored lesson or material for each weak topic.
  const detail = getAcademicSubjectDetail(attempt.subjectId);
  const overrides = useAcademicOverrides();
  const hasLesson = useCallback(
    (topicId: string) => {
      if (overrides?.lessons?.[`${attempt.subjectId}::${topicId}`]) return true;
      return getLesson(attempt.subjectId, topicId) !== undefined;
    },
    [overrides, attempt.subjectId],
  );
  const nextStepsCtx: BuildNextStepsContext | null = detail
    ? {
        subjectId: attempt.subjectId,
        subjectName: attempt.subjectName,
        chapters: detail.chapters,
        learningItems: detail.learningItems,
        hasLesson,
        adaptiveReport,
      }
    : null;

  const weakestTopic = weakestPerformance(byTopic);
  const weakestBloom = weakestPerformance(byBloom);

  const tone =
    attempt.score >= 70
      ? { ring: "text-emerald-500", label: "Strong" }
      : attempt.score >= 45
        ? { ring: "text-amber-500", label: "Developing" }
        : { ring: "text-destructive", label: "Needs work" };

  const answered = attempt.correct + attempt.incorrect;
  const accuracy = answered ? Math.round((attempt.correct / answered) * 100) : 0;

  const pos = visible.indexOf(selected);

  const history = [...attempts].sort((a, b) => b.submittedAt - a.submittedAt);
  const idx = history.findIndex((a) => a.attemptId === attempt.attemptId);
  const previous = idx >= 0 ? history[idx + 1] : undefined;
  const delta = previous ? attempt.score - previous.score : null;

  return (
    <div className="space-y-6">
      <Link
        to="/academic/dashboard/$subjectId/practice"
        params={{ subjectId: attempt.subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to practice
      </Link>

      <header className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6">
        <div className="flex flex-wrap items-start gap-6">
          <ScoreRing score={attempt.score} className={tone.ring} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {attempt.subjectCode} · {attempt.chapterName} · Attempt {attempt.attemptNo}
            </div>
            <h1 className="mt-1 text-2xl font-bold text-foreground">{attempt.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {tone.label}
              </span>
              {delta !== null && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    delta > 0
                      ? "bg-emerald-500/10 text-emerald-700"
                      : delta < 0
                        ? "bg-destructive/10 text-destructive"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {delta > 0 ? "+" : ""}
                  {delta} pts vs previous attempt
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">
                {formatWhen(attempt.submittedAt)}
              </span>
            </div>

            {history.length > 1 && onSelectAttempt && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Viewing
                </span>
                <Select value={attempt.attemptId} onValueChange={onSelectAttempt}>
                  <SelectTrigger className="h-9 w-[290px] bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {history.map((a, i) => (
                      <SelectItem key={a.attemptId} value={a.attemptId} className="text-xs">
                        Attempt {a.attemptNo} — {a.score}% · {formatWhen(a.submittedAt)}
                        {i === 0 ? " · Latest" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-[11px] text-muted-foreground">
                  {history.length} attempts on this set
                </span>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Stat label="Correct" value={attempt.correct} tone="emerald" />
              <Stat label="Incorrect" value={attempt.incorrect} tone="destructive" />
              <Stat label="Skipped" value={attempt.skipped} tone="muted" />
              <Stat label="Accuracy" value={`${accuracy}%`} tone="muted" />
              <Stat
                label="Time taken"
                value={`${Math.floor(attempt.seconds / 60)}m ${attempt.seconds % 60}s`}
                tone="muted"
                icon={<Clock className="h-3 w-3" />}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/practice/$practiceId/take"
                params={{ subjectId: attempt.subjectId, practiceId: attempt.practiceId }}
              >
                <Repeat className="h-4 w-4" /> Retry
              </Link>
            </Button>
            <Button asChild variant="secondary" className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/tutor"
                params={{ subjectId: attempt.subjectId }}
              >
                <TutorIcon className="h-5 w-5" /> Ask AI Tutor
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {(weakestTopic || weakestBloom) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <Target className="h-4 w-4 shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 text-sm text-foreground">
            Focus next on{" "}
            {weakestTopic && (
              <strong className="font-semibold">{weakestTopic.label}</strong>
            )}
            {weakestTopic && weakestBloom && " and "}
            {weakestBloom && (
              <strong className="font-semibold capitalize">
                {weakestBloom.label}
              </strong>
            )}
            {" — "}
            your weakest area
            {weakestTopic && weakestBloom ? "s" : ""} in this attempt.
          </p>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId/tutor"
              params={{ subjectId: attempt.subjectId }}
            >
              <TutorIcon className="h-4 w-4" /> Ask AI Tutor
            </Link>
          </Button>
        </div>
      )}

      {adaptiveReport && <AdaptiveSummary report={adaptiveReport} />}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TopicPerformanceDonut rows={byTopic} accuracy={accuracy} />
        <BloomPerformanceSteps rows={byBloom} weakestLabel={weakestBloom?.label} />
      </div>

      {nextStepsCtx && (
        <NextStepsPlan attempt={fromPracticeAttempt(attempt)} ctx={nextStepsCtx} />
      )}

      <section className="space-y-3">
        <div className="sticky top-0 z-10 space-y-3 rounded-2xl border border-border bg-card/95 p-4 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Question review
            </h2>
            <div className="flex items-center gap-1 rounded-full border border-border bg-muted/50 p-0.5">
              {(
                [
                  ["all", `All ${attempt.total}`],
                  ["incorrect", `Incorrect ${attempt.incorrect}`],
                  ["skipped", `Skipped ${attempt.skipped}`],
                ] as [Filter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
                    filter === key
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="py-2 text-xs text-muted-foreground">
              Nothing in this filter — nice work.
            </p>
          ) : (
            <div
              className="flex gap-2 overflow-x-auto px-1 py-3"
              role="tablist"
              aria-label="Questions"
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const next = pos + (e.key === "ArrowRight" ? 1 : -1);
                if (next >= 0 && next < visible.length) setSelected(visible[next]);
              }}
            >
              {visible.map((i) => {
                const st = status[i];
                const active = i === selected;
                return (
                  <button
                    key={attempt.questions[i].id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSelected(i)}
                    aria-label={`Question ${i + 1} — ${st}`}
                    className={cn(
                      "flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold tabular-nums transition-transform",
                      st === "skipped" && "bg-muted/60 text-muted-foreground",
                      st === "correct" &&
                        "bg-emerald-500/15 text-emerald-700",
                      st === "incorrect" && "bg-destructive/10 text-destructive",
                      active
                        ? "ring-2 ring-inset ring-primary"
                        : "hover:scale-105",
                    )}
                  >
                    {st === "correct" ? (
                      <Check className="h-3 w-3" />
                    ) : st === "incorrect" ? (
                      <X className="h-3 w-3" />
                    ) : (
                      <Minus className="h-3 w-3" />
                    )}
                    <span>{i + 1}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(() => {
          const q = attempt.questions[selected];
          if (!q) return null;
          const i = selected;
          const given = attempt.answers[q.id] ?? [];
          const st = status[i];
          return (
            <div key={q.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                  Question {i + 1} of {attempt.total}
                </span>
                <Chip>{q.topicName}</Chip>
                <Chip className="capitalize">{q.bloomLevel}</Chip>
                <Chip className="capitalize">{q.difficulty}</Chip>
                <Chip>
                  {q.marks} mark{q.marks === 1 ? "" : "s"}
                </Chip>
                <span
                  className={cn(
                    "ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    st === "skipped"
                      ? "bg-muted text-muted-foreground"
                      : st === "correct"
                        ? "bg-emerald-500/10 text-emerald-700"
                        : "bg-destructive/10 text-destructive",
                  )}
                >
                  {st === "skipped" ? (
                    <>
                      <CircleSlash className="h-3 w-3" /> Skipped
                    </>
                  ) : st === "correct" ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Correct
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> Incorrect
                    </>
                  )}
                </span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">
                {q.stem}
              </p>
              {q.media && <QuestionMedia media={q.media} className="mt-3" />}
              <OptionList question={q} given={given} revealed readOnly />
              <div className="mt-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Why this answer
                </div>
                <p className="mt-1 text-sm leading-relaxed text-foreground">
                  {q.explanation}
                </p>
              </div>
            </div>
          );
        })()}

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={pos <= 0}
            onClick={() => setSelected(visible[Math.max(0, pos - 1)])}
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground">
            {visible.length ? pos + 1 : 0} / {visible.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={pos < 0 || pos >= visible.length - 1}
            onClick={() =>
              setSelected(visible[Math.min(visible.length - 1, pos + 1)])
            }
          >
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}

function group(
  attempt: PracticeAttempt,
  key: (q: PracticeAttempt["questions"][number]) => string,
): Row[] {
  const map = new Map<string, Row>();
  for (const q of attempt.questions) {
    const label = key(q);
    const row = map.get(label) ?? { label, hit: 0, total: 0 };
    row.total++;
    if (isCorrect(q, attempt.answers[q.id])) row.hit++;
    map.set(label, row);
  }
  return [...map.values()];
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string | number;
  tone: "emerald" | "destructive" | "muted";
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/70 px-3 py-2">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 text-lg font-bold tabular-nums",
          tone === "emerald" && "text-emerald-600",
          tone === "destructive" && "text-destructive",
          tone === "muted" && "text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function Chip({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

function ScoreRing({ score, className }: { score: number; className?: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} className="stroke-muted" strokeWidth="9" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={r}
          className={cn("transition-all", className)}
          stroke="currentColor"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.max(0, Math.min(100, score))) / 100}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums text-foreground">{score}%</span>
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Score
        </span>
      </div>
    </div>
  );
}


/** Mastery, difficulty path and per-topic mastery for an adaptive attempt. */
function AdaptiveSummary({ report }: { report: AdaptiveReport }) {
  const tone =
    report.band === "strong"
      ? "text-emerald-600"
      : report.band === "developing"
        ? "text-amber-600"
        : "text-destructive";
  const bandLabel =
    report.band === "strong"
      ? "Strong mastery"
      : report.band === "developing"
        ? "Developing mastery"
        : "Needs work";

  return (
    <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
          <Sparkles className="h-3 w-3" /> Adaptive test
        </span>
        <h2 className="text-sm font-semibold text-foreground">
          Where you stand on this material
        </h2>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[220px_1fr]">
        <div className="self-start rounded-xl border border-border bg-card p-4">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Estimated mastery
          </div>
          <div className={cn("mt-1 text-4xl font-bold tabular-nums", tone)}>
            {report.mastery}
            <span className="text-lg text-muted-foreground">/100</span>
          </div>
          <div className="mt-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            likely range {report.masteryLow}–{report.masteryHigh}
          </div>
          <div className="mt-1 text-xs font-semibold text-foreground">{bandLabel}</div>
          {/* Point estimate with its ±1 standard-error band. */}
          <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="absolute inset-y-0 rounded-full bg-primary/25"
              style={{
                left: `${report.masteryLow}%`,
                width: `${Math.max(2, report.masteryHigh - report.masteryLow)}%`,
              }}
            />
            <div
              className="absolute inset-y-0 w-1 rounded-full bg-primary"
              style={{ left: `calc(${report.mastery}% - 2px)` }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Item-response scoring: based on the difficulty and quality of what
            you answered, not just how many — confidence {report.confidence}%.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Difficulty path
            </div>
            <div className="mt-2 flex items-end gap-1.5">
              {report.path.map((step, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className={cn(
                      "w-full rounded-t-md",
                      step.correct ? "bg-emerald-500/70" : "bg-destructive/60",
                    )}
                    style={{ height: `${16 + step.difficulty * 52}px` }}
                    title={`${step.label} · ${Math.round(step.difficulty * 100)} difficulty · ${
                      step.correct ? "correct" : "missed"
                    }`}
                  />
                  <span className="text-[9px] tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Taller bars are harder questions. The test climbed when you were
              right and eased off when you were not.
            </p>
          </div>

          <ConfidenceCurve report={report} />



          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Topic mastery
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {report.topics.map((t) => (
                <div
                  key={t.topic}
                  className="rounded-xl border border-border bg-card p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-foreground">
                      {t.topic}
                    </span>
                    <span className="text-xs font-bold tabular-nums text-foreground">
                      {t.mastery}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        t.mastery >= 70
                          ? "bg-emerald-500"
                          : t.mastery >= 45
                            ? "bg-amber-500"
                            : "bg-destructive",
                      )}
                      style={{ width: `${t.mastery}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {t.hit}/{t.served} correct
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * How the mastery estimate and its error band tightened question by question —
 * the visual argument for why the test could stop when it did.
 */
function ConfidenceCurve({ report }: { report: AdaptiveReport }) {
  const pts = report.infoCurve ?? [];
  if (pts.length < 2) return null;
  const w = 100;
  const h = 40;
  const x = (i: number) => (i / (pts.length - 1)) * w;
  const y = (m: number) => h - (m / 100) * h;
  const band = (p: (typeof pts)[number]) =>
    Math.min(30, Math.max(2, (p.se / 6) * 100));

  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.mastery)}`).join(" ");
  const upper = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(Math.min(100, p.mastery + band(p)))}`);
  const lower = pts
    .map((p, i) => `${x(i)},${y(Math.max(0, p.mastery - band(p)))}`)
    .reverse();
  const area = `${upper.join(" ")} L${lower.join(" L")} Z`;

  return (
    <div>
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        Confidence over the test
      </div>
      <div className="mt-2 rounded-xl border border-border bg-card p-3">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="h-20 w-full"
          role="img"
          aria-label="Mastery estimate and confidence band across the test"
        >
          <path d={area} className="fill-primary/15" />
          <path
            d={line}
            className="stroke-primary"
            fill="none"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Q1</span>
          <span>
            Band narrows as the estimate settles — final ±
            {Math.round(Math.min(3, report.se) * (100 / 6))} points
          </span>
          <span>Q{pts.length}</span>
        </div>
      </div>
    </div>
  );
}

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
