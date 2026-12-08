import { CURRENT_STUDENT_ID, recordSeen } from "@/lib/ops/generate-paper";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Layers,
  ListChecks,
  LogOut,
  Play,
  Repeat,
  Settings2,
  Sparkles,
  Timer,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { QuestionMedia } from "./question-media";
import {
  calibrationEntries,
  estimateAbility,
  selectNextQuestion,
  shouldStop,
} from "./adaptive-engine";
import { recordAttemptExposures } from "./item-calibration";

import type { PracticeQuestion, PracticeSession } from "./practice-types";
import {
  attemptKey,
  clearProgress,
  gradeAttempt,
  isCorrect,
  loadAttempts,
  loadProgress,
  saveProgress,
  type AnswerMap,
} from "./attempt-store";

const fmtClock = (s: number) =>
  `${Math.floor(s / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(s % 60)
    .toString()
    .padStart(2, "0")}`;

export function PracticePlayer({ session }: { session: PracticeSession }) {
  const navigate = useNavigate();
  const key = attemptKey(session.subjectId, session.practiceId);

  const [phase, setPhase] = useState<"intro" | "running">("intro");
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [elapsed, setElapsed] = useState(0);
  const [resumable, setResumable] = useState(false);
  const [attemptsTaken, setAttemptsTaken] = useState(0);
  const [exitOpen, setExitOpen] = useState(false);
  const adaptive = session.adaptive;
  /** Adaptive tests grow this list one question at a time. */
  const [served, setServed] = useState<PracticeQuestion[]>(() =>
    adaptive ? session.questions.slice(0, 1) : session.questions,
  );
  const startedAt = useRef<number>(Date.now());

  const questions = adaptive ? served : session.questions;
  const plannedTotal = adaptive ? adaptive.length : session.questions.length;

  useEffect(() => {
    const p = loadProgress(key);
    if (p && Object.keys(p.answers).length > 0) setResumable(true);
    setAttemptsTaken(loadAttempts(key).length);
  }, [key]);

  // Lock page scroll while the full-screen player is running.
  useEffect(() => {
    if (phase !== "running") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  const exitNow = useCallback(() => {
    saveProgress({
      key,
      startedAt: startedAt.current,
      answers,
      flagged,
      index,
      servedIds: served.map((x) => x.id),
    });
    setExitOpen(false);
    navigate({
      to: "/academic/dashboard/$subjectId/practice",
      params: { subjectId: session.subjectId },
    });
  }, [answers, flagged, index, key, navigate, served, session.subjectId]);


  const q = questions[index];
  const limitSeconds = session.timeLimitMinutes * 60;
  const remaining = limitSeconds > 0 ? Math.max(0, limitSeconds - elapsed) : 0;

  const submit = useCallback(() => {
    const attempt = gradeAttempt({ ...session, questions }, answers, elapsed);
    // Submitting (the time-out auto-submit included) counts the paper as seen; pinned questions never count.
    if (session.setId) recordSeen(CURRENT_STUDENT_ID, session.setId, questions);
    // Feed the responses back into item calibration so the bank's difficulty
    // estimates improve with every attempt taken.
    if (session.adaptive) {
      recordAttemptExposures(
        calibrationEntries(session.adaptive, questions, answers),
      );
    }
    navigate({
      to: "/academic/dashboard/$subjectId/practice/$practiceId/result",
      params: { subjectId: session.subjectId, practiceId: session.practiceId },
      search: { attempt: attempt.attemptId },
    });
  }, [answers, elapsed, navigate, questions, session]);

  // Timer
  useEffect(() => {
    if (phase !== "running") return;
    const t = setInterval(() => {
      setElapsed(Math.round((Date.now() - startedAt.current) / 1000));
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Auto-submit when the clock runs out.
  useEffect(() => {
    if (phase !== "running" || limitSeconds <= 0) return;
    if (elapsed >= limitSeconds) submit();
  }, [elapsed, limitSeconds, phase, submit]);

  // Persist progress
  useEffect(() => {
    if (phase !== "running") return;
    saveProgress({
      key,
      startedAt: startedAt.current,
      answers,
      flagged,
      index,
      servedIds: served.map((x) => x.id),
    });
  }, [answers, flagged, index, key, phase, served]);

  const answeredCount = useMemo(
    () => questions.filter((x) => (answers[x.id] ?? []).length > 0).length,
    [answers, questions],
  );

  /** Live hybrid (Elo + IRT) ability estimate, adaptive tests only. */
  const estimate = useMemo(
    () =>
      adaptive
        ? estimateAbility(adaptive, served, answers)
        : { unit: 0.5, logit: 0, se: Infinity, answered: 0, eloUnit: 0.5, irtLogit: 0 },
    [adaptive, answers, served],
  );
  const theta = estimate.unit;

  /** True once the adaptive engine has enough evidence (or ran the length). */
  const adaptiveDone = useMemo(
    () =>
      !!adaptive &&
      shouldStop(
        adaptive,
        served,
        answers,
        adaptive.pool.length - served.length,
      ),
    [adaptive, answers, served],
  );

  /** Serve the next adaptive item, matched to the current ability estimate. */
  const advanceAdaptive = useCallback(() => {
    if (!adaptive) return;
    const next = selectNextQuestion(
      adaptive,
      adaptive.pool,
      served,
      answers,
      theta,
      key,
    );
    if (!next) return;
    setServed((prev) => [...prev, next]);
    setIndex(served.length);
  }, [adaptive, answers, key, served, theta]);

  const start = (resume: boolean) => {
    if (resume) {
      const p = loadProgress(key);
      if (p) {
        const restored =
          adaptive && p.servedIds?.length
            ? p.servedIds
                .map((id) => adaptive.pool.find((x) => x.id === id))
                .filter((x): x is PracticeQuestion => !!x)
            : null;
        if (restored?.length) setServed(restored);
        setAnswers(p.answers);
        setFlagged(p.flagged ?? []);
        setIndex(
          Math.min(
            p.index ?? 0,
            (restored?.length ?? session.questions.length) - 1,
          ),
        );
        startedAt.current = p.startedAt || Date.now();
      }
    } else {
      clearProgress(key);
      setAnswers({});
      setFlagged([]);
      setIndex(0);
      if (adaptive) setServed(session.questions.slice(0, 1));
      setChecked({});
      startedAt.current = Date.now();
    }
    setElapsed(0);
    setPhase("running");
  };

  const pick = (optIndex: number) => {
    if (!q) return;
    if (session.reveal === "immediate" && checked[q.id]) return;
    setAnswers((prev) => {
      const cur = prev[q.id] ?? [];
      if (q.multi) {
        return {
          ...prev,
          [q.id]: cur.includes(optIndex)
            ? cur.filter((i) => i !== optIndex)
            : [...cur, optIndex],
        };
      }
      return { ...prev, [q.id]: [optIndex] };
    });
  };

  if (phase === "intro") {
    return (
      <IntroScreen
        session={session}
        resumable={resumable}
        attemptsTaken={attemptsTaken}
        onStart={start}
      />
    );
  }

  if (!q) return null;

  const given = answers[q.id] ?? [];
  const revealed = session.reveal === "immediate" && !!checked[q.id];
  const last = adaptive
    ? adaptiveDone && index === questions.length - 1
    : index === questions.length - 1;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="mx-auto max-w-4xl space-y-5 px-4 pb-16 pt-3 md:px-6">
      {/* Sticky status bar */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-border bg-background/85 px-4 py-3 backdrop-blur md:mx-0 md:rounded-xl md:border">

        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">
              {session.title}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {session.subjectCode} · {session.chapterName} · Question {index + 1}
              {adaptive ? ` of up to ${plannedTotal}` : ` of ${questions.length}`}
            </div>
          </div>
          {limitSeconds > 0 ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                remaining <= 60
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted text-foreground",
              )}
            >
              <Timer className="h-3.5 w-3.5" />
              {fmtClock(remaining)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium tabular-nums text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              {fmtClock(elapsed)}
            </span>
          )}
          <span className="rounded-full border border-border px-3 py-1 text-xs font-medium tabular-nums text-muted-foreground">
            {answeredCount}/{questions.length} answered
          </span>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setExitOpen(true)}
          >
            <LogOut className="h-4 w-4" /> Exit
          </Button>
          <Button size="sm" onClick={submit}>
            Submit test
          </Button>

        </div>

        {/* Adaptive ladder — no palette, the next item depends on this answer. */}
        {adaptive ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Adaptive
            </span>
            <span className="text-muted-foreground">
              Difficulty is tracking your answers
            </span>
            <div className="relative h-1.5 w-40 overflow-hidden rounded-full bg-muted">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-500"
                style={{ width: `${Math.round(theta * 100)}%` }}
              />
            </div>
            <span className="font-semibold tabular-nums text-foreground">
              {theta > 0.66 ? "Harder" : theta < 0.4 ? "Easier" : "On level"}
            </span>
            {estimate.answered >= 2 && Number.isFinite(estimate.se) && (
              <span className="text-muted-foreground">
                · confidence{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {Math.round(
                    Math.max(0, Math.min(1, 1 - estimate.se / 1.2)) * 100,
                  )}
                  %
                </span>
              </span>
            )}
          </div>
        ) : (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {questions.map((item, i) => {
            const done = (answers[item.id] ?? []).length > 0;
            const isFlag = flagged.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to question ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  "relative h-7 w-7 rounded-md border text-[11px] font-semibold tabular-nums transition-colors",
                  i === index
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40",
                )}
              >
                {i + 1}
                {isFlag && (
                  <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>
        )}
      </div>

      {/* Question */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <Chip>{q.topicName}</Chip>
          <Chip className="capitalize">{q.difficulty}</Chip>
          <Chip className="capitalize">{q.bloomLevel}</Chip>
          {q.multi && <Chip className="text-primary">Select all that apply</Chip>}
          <button
            type="button"
            onClick={() =>
              setFlagged((f) =>
                f.includes(q.id) ? f.filter((x) => x !== q.id) : [...f, q.id],
              )
            }
            className={cn(
              "ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              flagged.includes(q.id)
                ? "border-amber-500/50 bg-amber-500/10 text-amber-700"
                : "border-border text-muted-foreground hover:border-amber-500/50",
            )}
          >
            <Flag className="h-3 w-3" />
            {flagged.includes(q.id) ? "Flagged" : "Flag for review"}
          </button>
        </div>

        <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-foreground">
          {q.stem}
        </p>
        {q.media && <QuestionMedia media={q.media} className="mt-4" />}

        <OptionList
          question={q}
          given={given}
          revealed={revealed}
          onPick={pick}
        />

        {revealed && (
          <div
            className={cn(
              "mt-4 rounded-xl border p-4",
              isCorrect(q, given)
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-destructive/30 bg-destructive/5",
            )}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              {isCorrect(q, given) ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700">Correct</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-destructive" />
                  <span className="text-destructive">Not quite</span>
                </>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground">
              {q.explanation}
            </p>
          </div>
        )}
      </div>

      {/* Footer nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {adaptive ? (
          <span className="text-xs text-muted-foreground">
            Adaptive test — each question is chosen from your answers so far, so
            you cannot go back.
          </span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </Button>
        )}
        <div className="flex items-center gap-2">
          {session.reveal === "immediate" && !revealed && (
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              disabled={given.length === 0}
              onClick={() => setChecked((c) => ({ ...c, [q.id]: true }))}
            >
              <Check className="h-4 w-4" /> Check answer
            </Button>
          )}
          {last ? (
            <Button size="sm" className="gap-1.5" onClick={submit}>
              Finish & see results <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="sm"
              className="gap-1.5"
              disabled={adaptive ? given.length === 0 : false}
              onClick={() =>
                adaptive
                  ? advanceAdaptive()
                  : setIndex((i) => Math.min(questions.length - 1, i + 1))
              }
            >
              Next question <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      </div>

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exit this practice test?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answeredCount} of {questions.length}{" "}
              questions. Your progress is saved and the timer stops — you can come
              back and resume this attempt exactly where you left off. Nothing is
              graded until you submit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep practising</AlertDialogCancel>
            <AlertDialogAction onClick={exitNow}>Save &amp; exit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

}

export function OptionList({
  question,
  given,
  revealed,
  onPick,
  readOnly,
}: {
  question: PracticeQuestion;
  given: number[];
  revealed: boolean;
  onPick?: (i: number) => void;
  readOnly?: boolean;
}) {
  const hasImages = question.options.some((o) => o.media);
  return (
    <div
      className={cn(
        "mt-4 gap-2",
        hasImages ? "grid sm:grid-cols-2" : "grid",
      )}
    >
      {question.options.map((opt, i) => {
        const selected = given.includes(i);
        const correct = question.correctIndexes.includes(i);
        const tone = revealed
          ? correct
            ? "border-emerald-500/60 bg-emerald-500/5"
            : selected
              ? "border-destructive/60 bg-destructive/5"
              : "border-border bg-background"
          : selected
            ? "border-primary bg-primary/5"
            : "border-border bg-background hover:border-primary/40";
        return (
          <button
            key={i}
            type="button"
            disabled={readOnly}
            onClick={() => onPick?.(i)}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3 text-left transition-all",
              tone,
              !readOnly && "hover:shadow-sm",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border text-[10px] font-bold",
                question.multi ? "rounded-md" : "rounded-full",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground",
              )}
            >
              {selected ? <Check className="h-3 w-3" /> : String.fromCharCode(65 + i)}
            </span>
            <span className="min-w-0 flex-1">
              {opt.media && (
                <img
                  src={opt.media}
                  alt=""
                  className="mb-2 h-32 w-full rounded-lg border border-border bg-background object-contain"
                  loading="lazy"
                />
              )}
              <span className="block text-sm text-foreground">{opt.text}</span>
            </span>
            {revealed && correct && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            {revealed && !correct && selected && (
              <XCircle className="h-4 w-4 shrink-0 text-destructive" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function IntroScreen({
  session,
  resumable,
  attemptsTaken,
  onStart,
}: {
  session: PracticeSession;
  resumable: boolean;
  attemptsTaken: number;
  onStart: (resume: boolean) => void;
}) {
  const left = Math.max(0, session.retakes - attemptsTaken);
  return (
    <div className="space-y-5">
      <Link
        to="/academic/dashboard/$subjectId/practice"
        params={{ subjectId: session.subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" /> Back to practice
      </Link>

      <header className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {session.subjectCode} · {session.chapterName} · {session.topicName}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-foreground">{session.title}</h1>
          {session.adaptive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Adaptive test
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Multimedia practice test — questions may include images, video, or short
          scenarios. {session.sourceLabel}.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            icon={<ListChecks className="h-4 w-4" />}
            label="Questions"
            value={
              session.adaptive
                ? `Up to ${session.questionCount}`
                : String(session.questionCount)
            }
          />
          <Stat icon={<Layers className="h-4 w-4" />} label="Difficulty" value={session.difficulty} />
          <Stat
            icon={<Clock className="h-4 w-4" />}
            label="Time limit"
            value={session.timeLimitMinutes ? `${session.timeLimitMinutes} min` : "Untimed"}
          />
          <Stat
            icon={<Repeat className="h-4 w-4" />}
            label="Attempts left"
            value={`${left} of ${session.retakes}`}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button className="gap-1.5" onClick={() => onStart(false)}>
            <Play className="h-4 w-4" />
            {attemptsTaken > 0 ? "Start a fresh attempt" : "Start practice"}
          </Button>
          {resumable && (
            <Button variant="secondary" className="gap-1.5" onClick={() => onStart(true)}>
              <Repeat className="h-4 w-4" /> Resume where I left off
            </Button>
          )}
          {attemptsTaken > 0 && (
            <Button asChild variant="outline" className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/practice/$practiceId/result"
                params={{ subjectId: session.subjectId, practiceId: session.practiceId }}
              >
                View last result
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Settings2 className="h-4 w-4 text-primary" /> How this test works
        </div>
        <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          {session.adaptive ? (
            <>
              <li>
                • Adaptive: each next question is picked from the bank to match
                how you are doing, so the test finds your true level fast.
              </li>
              <li>
                • Answer to move on — you cannot go back, and the test may finish
                early once your mastery is clear.
              </li>
            </>
          ) : (
            <li>• One question at a time, with a palette to jump around.</li>
          )}
          <li>• Flag anything you want to revisit before submitting.</li>
          <li>
            •{" "}
            {session.reveal === "immediate"
              ? "Check your answer as you go — explanations appear immediately."
              : "Answers and explanations are revealed at the end."}
          </li>
          <li>• Your progress is saved, so a refresh will not lose answers.</li>
        </ul>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background/70 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-lg font-bold text-foreground">{value}</div>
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
        "inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 font-medium text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
