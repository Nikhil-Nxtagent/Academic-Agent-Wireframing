import { fmtMarks } from "@/lib/ops/set-rules";
import { useCallback, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Mic,
  Minus,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { QuestionMedia } from "../practice/question-media";
import { OptionList } from "../practice/practice-player";
import { masteryReport, type AdaptiveReport } from "../practice/adaptive-engine";
import { EVENT_META, integrityBand } from "./proctoring";
import { toAdaptiveAnswers, type AssessmentAttempt } from "./assessment-attempt-store";
import { formatLabel } from "./assessment-types";
import { NextStepsPlan } from "../practice/next-steps-plan";
import { AnswerDepthCard } from "./depth/answer-depth-card";
import { FoundationsQuestionAnalysis } from "./foundations-question-analysis";
import {
  BloomPerformanceSteps,
  TopicPerformanceDonut,
  weakestPerformance,
  type PerformanceRow,
} from "../results/performance-visuals";
import type {
  BuildNextStepsContext,
  NextStepsAttempt,
} from "../practice/next-steps";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { useAcademicOverrides } from "@/data/academic-bridge";
import { getLesson } from "@/components/academic/study/lessons";

const BLOOM_ORDER = ["remember", "understand", "apply", "analyze", "evaluate", "create"];

type Row = PerformanceRow;

export function AssessmentResult({
  attempt,
  attempts = [],
  onSelectAttempt,
}: {
  attempt: AssessmentAttempt;
  attempts?: AssessmentAttempt[];
  onSelectAttempt?: (attemptId: string) => void;
}) {
  const [selected, setSelected] = useState(0);

  const status = attempt.questions.map((q) => {
    const o = attempt.outcomes[q.id];
    if (!o) return "skipped" as const;
    if (o.earned <= 0 && !o.correct && !hasAnything(attempt, q.id)) return "skipped" as const;
    return o.correct ? ("correct" as const) : ("incorrect" as const);
  });

  // Guided remediation plan — same component the practice result uses, but
  // correctness comes from the graded outcomes (rubrics included).
  const detail = getAcademicSubjectDetail(attempt.subjectId);
  const overrides = useAcademicOverrides();
  const hasLesson = useCallback(
    (topicId: string) => {
      if (overrides?.lessons?.[`${attempt.subjectId}::${topicId}`]) return true;
      return getLesson(attempt.subjectId, topicId) !== undefined;
    },
    [overrides, attempt.subjectId],
  );

  const byTopic = group(attempt, (i) => attempt.questions[i].topicName);
  const byBloom = group(attempt, (i) => attempt.questions[i].bloomLevel).sort(
    (a, b) =>
      BLOOM_ORDER.indexOf(a.label.toLowerCase()) - BLOOM_ORDER.indexOf(b.label.toLowerCase()),
  );
  const weakestTopic = weakestPerformance(byTopic);
  const weakestBloom = weakestPerformance(byBloom);
  const isFoundations = attempt.chapterName.trim().toLowerCase() === "foundations";

  const adaptiveReport = useMemo<AdaptiveReport | null>(
    () =>
      attempt.adaptive
        ? masteryReport(
            attempt.adaptive,
            attempt.questions,
            toAdaptiveAnswers(attempt.questions, attempt.responses),
          )
        : null,
    [attempt],
  );

  const nextStepsAttempt = useMemo<NextStepsAttempt>(
    () => ({
      attemptId: attempt.attemptId,
      title: attempt.title,
      score: attempt.score,
      questions: attempt.questions,
      isCorrect: (q) => attempt.outcomes[q.id]?.correct === true,
    }),
    [attempt],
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


  const passed = attempt.score >= attempt.passMark;
  const tone = passed
    ? { ring: "text-emerald-500", label: "Passed" }
    : attempt.score >= attempt.passMark - 15
      ? { ring: "text-amber-500", label: "Just below the pass mark" }
      : { ring: "text-destructive", label: "Not passed" };

  const history = [...attempts].sort((a, b) => b.submittedAt - a.submittedAt);
  const idx = history.findIndex((a) => a.attemptId === attempt.attemptId);
  const previous = idx >= 0 ? history[idx + 1] : undefined;
  const delta = previous ? attempt.score - previous.score : null;

  const band = integrityBand(attempt.proctoring.integrity);
  const q = attempt.questions[selected];
  const outcome = q ? attempt.outcomes[q.id] : undefined;
  const response = q ? attempt.responses[q.id] : undefined;

  return (
    <div className="space-y-6">
      <Link
        to="/academic/dashboard/$subjectId/assessments"
        params={{ subjectId: attempt.subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to assessments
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
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  passed ? "bg-emerald-500/10 text-emerald-700" : "bg-destructive/10 text-destructive",
                )}
              >
                {tone.label} · pass mark {attempt.passMark}%
              </span>
              {attempt.viva && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                  <Mic className="h-3 w-3" /> Viva voce
                </span>
              )}
              {delta !== null && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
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
              <span className="text-[11px] text-muted-foreground">{formatWhen(attempt.submittedAt)}</span>
            </div>

            {history.length > 1 && onSelectAttempt && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Viewing
                </span>
                <Select value={attempt.attemptId} onValueChange={onSelectAttempt}>
                  <SelectTrigger className="h-9 w-[300px] bg-background text-xs">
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
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Stat label="Objective" value={`${fmtMarks(attempt.objective.earned)}/${attempt.objective.possible}`} />
              <Stat label="Written / code / spoken" value={`${fmtMarks(attempt.written.earned)}/${attempt.written.possible}`} />
              <Stat label="Correct" value={attempt.correct} tone="emerald" />
              <Stat label="Skipped" value={attempt.skipped} />
              <Stat
                label="Time taken"
                value={`${Math.floor(attempt.seconds / 60)}m ${attempt.seconds % 60}s`}
                icon={<Clock className="h-3 w-3" />}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/assessments/$assessmentId/take"
                params={{ subjectId: attempt.subjectId, assessmentId: attempt.assessmentId }}
              >
                <Repeat className="h-4 w-4" /> Retake
              </Link>
            </Button>
            <Button asChild variant="secondary" className="gap-1.5">
              <Link to="/academic/dashboard/$subjectId/tutor" params={{ subjectId: attempt.subjectId }}>
                <TutorIcon className="h-5 w-5" /> Ask AI Tutor
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Proctoring / integrity */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <ShieldCheck
            className={cn(
              "h-5 w-5",
              band.tone === "emerald"
                ? "text-emerald-600"
                : band.tone === "amber"
                  ? "text-amber-600"
                  : "text-destructive",
            )}
          />
          <div>
            <div className="text-sm font-semibold text-foreground">Proctoring &amp; integrity</div>
            <div className="text-[11px] text-muted-foreground">
              Simulated monitoring — camera, focus and paste signals from this attempt
            </div>
          </div>
          <div className="ml-auto text-right">
            <div
              className={cn(
                "text-3xl font-bold tabular-nums",
                band.tone === "emerald"
                  ? "text-emerald-600"
                  : band.tone === "amber"
                    ? "text-amber-600"
                    : "text-destructive",
              )}
            >
              {attempt.proctoring.integrity}
              <span className="text-base text-muted-foreground">/100</span>
            </div>
            <div className="text-[11px] font-medium text-foreground">{band.label}</div>
          </div>
        </div>

        {attempt.proctoring.events.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            No integrity events were recorded during this attempt.
          </p>
        ) : (
          <ul className="mt-4 space-y-1.5">
            {attempt.proctoring.events.map((e) => {
              const meta = EVENT_META[e.kind];
              return (
                <li
                  key={e.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-xs"
                >
                  <span className="w-14 shrink-0 tabular-nums text-muted-foreground">
                    {Math.floor(e.atSeconds / 60)}:{String(e.atSeconds % 60).padStart(2, "0")}
                  </span>
                  <span className="font-medium text-foreground">{meta.label}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.detail}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
                      meta.severity === "high"
                        ? "bg-destructive/10 text-destructive"
                        : meta.severity === "medium"
                          ? "bg-amber-500/10 text-amber-700"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {meta.severity}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {adaptiveReport && (
        <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Adaptive assessment
            </span>
            <h2 className="text-sm font-semibold text-foreground">Estimated mastery</h2>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <div className="text-4xl font-bold tabular-nums text-primary">
              {adaptiveReport.mastery}
              <span className="text-lg text-muted-foreground">/100</span>
            </div>
            <div className="text-xs text-muted-foreground">
              likely range {adaptiveReport.masteryLow}–{adaptiveReport.masteryHigh} · confidence{" "}
              {adaptiveReport.confidence}%
            </div>
          </div>
          <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="absolute inset-y-0 rounded-full bg-primary/25"
              style={{
                left: `${adaptiveReport.masteryLow}%`,
                width: `${Math.max(2, adaptiveReport.masteryHigh - adaptiveReport.masteryLow)}%`,
              }}
            />
            <div
              className="absolute inset-y-0 w-1 rounded-full bg-primary"
              style={{ left: `calc(${adaptiveReport.mastery}% - 2px)` }}
            />
          </div>
        </section>
      )}

      {(weakestTopic || weakestBloom) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <Target className="h-4 w-4 shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 text-sm text-foreground">
            Focus next on {weakestTopic && <strong className="font-semibold">{weakestTopic.label}</strong>}
            {weakestTopic && weakestBloom && " and "}
            {weakestBloom && <strong className="font-semibold capitalize">{weakestBloom.label}</strong>}
            {" — your lowest-scoring area"}{weakestTopic && weakestBloom ? "s" : ""} in this assessment.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/academic/dashboard/$subjectId/tutor" params={{ subjectId: attempt.subjectId }}>
              <TutorIcon className="h-4 w-4" /> Ask AI Tutor
            </Link>
          </Button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <TopicPerformanceDonut rows={byTopic} accuracy={attempt.score} marksLabel />
        <BloomPerformanceSteps rows={byBloom} weakestLabel={weakestBloom?.label} marksLabel />
      </div>

      {nextStepsCtx && (
        <NextStepsPlan attempt={nextStepsAttempt} ctx={nextStepsCtx} />
      )}

      {/* Question review */}
      <section className="space-y-3">
        <div className="sticky top-0 z-10 rounded-2xl border border-border bg-card/95 p-4 backdrop-blur">
          <h2 className="text-sm font-semibold text-foreground">Question review</h2>
          <div className="mt-2 flex gap-2 overflow-x-auto px-1 py-2">
            {attempt.questions.map((item, i) => {
              const st = status[i];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-label={`Question ${i + 1} — ${st}`}
                  className={cn(
                    "flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold tabular-nums transition-transform",
                    st === "skipped" && "bg-muted/60 text-muted-foreground",
                    st === "correct" && "bg-emerald-500/15 text-emerald-700",
                    st === "incorrect" && "bg-destructive/10 text-destructive",
                    i === selected ? "ring-2 ring-inset ring-primary" : "hover:scale-105",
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
        </div>

        {q && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                Question {selected + 1} of {attempt.total}
              </span>
              <Chip>{formatLabel[q.answerFormat]}</Chip>
              <Chip>{q.topicName}</Chip>
              <Chip className="capitalize">{q.bloomLevel}</Chip>
              <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                {fmtMarks(outcome?.earned ?? 0)} / {q.marks} marks
              </span>
            </div>

            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground">{q.stem}</p>
            {q.media && <QuestionMedia media={q.media} className="mt-3" />}

            {q.answerFormat === "options" ? (
              <OptionList question={q} given={response?.options ?? []} revealed readOnly />
            ) : (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Your answer
                  </div>
                  {q.answerFormat === "voice" && response?.audioUrl && (
                    <audio controls src={response.audioUrl} className="mt-2 h-9 w-full" />
                  )}
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                    {(q.answerFormat === "voice" ? response?.transcript : response?.text) ||
                      "No answer submitted."}
                  </pre>
                </div>

                {q.answerFormat === "voice" && outcome?.rubric && (
                  <AnswerDepthCard rubric={outcome.rubric} />
                )}

                {outcome?.rubric && (

                  <div className="rounded-xl border border-border bg-card p-3">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-primary" />
                      <span className="text-xs font-semibold text-foreground">Rubric breakdown</span>
                      <span className="ml-auto text-xs font-semibold tabular-nums text-primary">
                        {Math.round(outcome.rubric.score * 100)}%
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {outcome.rubric.coverage.map((c) => (
                        <li key={c.point} className="flex items-start gap-2 text-xs">
                          {c.hit ? (
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                          )}
                          <span className={c.hit ? "text-foreground" : "text-muted-foreground"}>
                            {c.point}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <MiniBar label="Coverage" value={outcome.rubric.coverageScore} />
                      <MiniBar label="Depth" value={outcome.rubric.depthScore} />
                      <MiniBar label="Structure" value={outcome.rubric.structureScore} />
                    </div>
                    <ul className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
                      {outcome.rubric.notes.map((n) => (
                        <li key={n}>• {n}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {q.modelAnswer && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                      Model answer
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {q.modelAnswer}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                Why this answer
              </div>
              <p className="mt-1 text-sm leading-relaxed text-foreground">{q.explanation}</p>
            </div>
            {isFoundations && (
              <FoundationsQuestionAnalysis
                attempt={attempt}
                question={q}
                response={response}
                outcome={outcome}
              />
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={selected === 0}
            onClick={() => setSelected((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground">
            {selected + 1} / {attempt.total}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={selected >= attempt.total - 1}
            onClick={() => setSelected((s) => Math.min(attempt.total - 1, s + 1))}
          >
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </section>
    </div>
  );
}

function hasAnything(attempt: AssessmentAttempt, id: string) {
  const r = attempt.responses[id];
  return !!(r && ((r.options?.length ?? 0) > 0 || r.text?.trim() || r.transcript?.trim()));
}

function group(attempt: AssessmentAttempt, key: (i: number) => string): Row[] {
  const map = new Map<string, Row>();
  attempt.questions.forEach((q, i) => {
    const label = key(i);
    const row = map.get(label) ?? { label, hit: 0, total: 0 };
    row.total += q.marks;
    row.hit += Math.max(0, attempt.outcomes[q.id]?.earned ?? 0);
    map.set(label, row);
  });
  return [...map.values()];
}

function MiniBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(value * 100)}%</span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value * 100}%` }} />
      </div>
    </div>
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
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Score</span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string | number;
  tone?: "emerald";
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-2.5">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 text-lg font-bold tabular-nums",
          tone === "emerald" ? "text-emerald-600" : "text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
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

function formatWhen(ts: number) {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
