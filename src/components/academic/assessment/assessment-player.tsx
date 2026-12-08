import { CURRENT_STUDENT_ID, recordSeen } from "@/lib/ops/generate-paper";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Clock,
  Flag,
  LogOut,
  ShieldCheck,
  Sparkles,
  Timer,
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
import { QuestionMedia } from "../practice/question-media";
import { OptionList } from "../practice/practice-player";
import {
  estimateAbility,
  selectNextQuestion,
  shouldStop,
} from "../practice/adaptive-engine";
import { AvatarPresenter } from "./avatar-presenter";
import { CameraTile } from "./camera-tile";
import { VivaStage } from "./viva-stage";
import {
  CodeAnswerInput,
  EssayAnswerInput,
  ShortAnswerInput,
  VoiceAnswerInput,
} from "./answer-inputs";
import {
  appendAssessmentAttempt,
  assessmentKey,
  clearAssessmentProgress,
  gradeAssessmentAttempt,
  hasResponse,
  loadAssessmentAttempts,
  loadAssessmentProgress,
  saveAssessmentProgress,
  toAdaptiveAnswers,
} from "./assessment-attempt-store";
import { EVENT_META, type ProctorEvent } from "./proctoring";
import {
  formatLabel,
  type AssessmentQuestion,
  type AssessmentSession,
  type ResponseMap,
} from "./assessment-types";

const fmtClock = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export function AssessmentPlayer({ session }: { session: AssessmentSession }) {
  const navigate = useNavigate();
  const key = assessmentKey(session.subjectId, session.assessmentId);
  const adaptive = session.adaptive;

  const [phase, setPhase] = useState<"intro" | "running">("intro");
  const [responses, setResponses] = useState<ResponseMap>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [served, setServed] = useState<AssessmentQuestion[]>(
    adaptive ? session.questions.slice(0, 1) : session.questions,
  );
  const [elapsed, setElapsed] = useState(0);
  const [exitOpen, setExitOpen] = useState(false);
  const [events, setEvents] = useState<ProctorEvent[]>([]);
  const startedAt = useRef(Date.now());
  const submitted = useRef(false);

  const questions = adaptive ? served : session.questions;
  const q = questions[index];
  const plannedTotal = adaptive ? adaptive.length : session.questions.length;
  const resumable = useMemo(() => !!loadAssessmentProgress(key), [key]);
  const attemptsTaken = useMemo(() => loadAssessmentAttempts(key).length, [key]);
  const answeredCount = questions.filter((x) => hasResponse(x, responses)).length;

  const limitSeconds = session.durationMinutes * 60;
  const remaining = Math.max(0, limitSeconds - elapsed);

  // Lock body scroll while the full-screen player is up.
  useEffect(() => {
    if (phase !== "running") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "running") return;
    const t = window.setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)),
      1000,
    );
    return () => window.clearInterval(t);
  }, [phase]);

  const logEvent = useCallback((kind: ProctorEvent["kind"], detail: string) => {
    setEvents((prev) => [
      ...prev,
      {
        id: `live-${prev.length}-${Date.now()}`,
        kind,
        atSeconds: Math.floor((Date.now() - startedAt.current) / 1000),
        severity: EVENT_META[kind].severity,
        detail,
      },
    ]);
  }, []);

  // Real integrity signals the browser can observe.
  useEffect(() => {
    if (phase !== "running") return;
    const onVis = () => {
      if (document.hidden) logEvent("tab-switch", "The tab was hidden during the attempt.");
    };
    const onBlur = () => logEvent("window-blur", "The assessment window lost focus.");
    const onPaste = () => logEvent("paste", "Text was pasted into an answer field.");
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("paste", onPaste);
    };
  }, [phase, logEvent]);

  // Persist progress.
  useEffect(() => {
    if (phase !== "running") return;
    saveAssessmentProgress({
      key,
      startedAt: startedAt.current,
      responses,
      flagged,
      index,
      servedIds: adaptive ? served.map((s) => s.id) : undefined,
      events,
      paper: adaptive ? undefined : session.questions,
    });
  }, [phase, key, responses, flagged, index, served, adaptive, events, session.questions]);

  const adaptiveAnswers = useMemo(
    () => toAdaptiveAnswers(served, responses),
    [served, responses],
  );
  const estimate = useMemo(
    () => (adaptive ? estimateAbility(adaptive, served, adaptiveAnswers) : null),
    [adaptive, served, adaptiveAnswers],
  );
  const adaptiveDone = useMemo(
    () =>
      adaptive
        ? shouldStop(adaptive, served, adaptiveAnswers, adaptive.pool.length - served.length)
        : false,
    [adaptive, served, adaptiveAnswers],
  );

  const submit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    const attempt = gradeAssessmentAttempt({
      session,
      questions,
      responses,
      seconds: Math.floor((Date.now() - startedAt.current) / 1000),
      attemptNo: loadAssessmentAttempts(key).length + 1,
      liveEvents: events,
    });
    appendAssessmentAttempt(attempt);
    // Adaptive papers grow as they go: everything served counts as seen.
    if (session.setId && adaptive) recordSeen(CURRENT_STUDENT_ID, session.setId, questions);
    clearAssessmentProgress(key);
    document.body.style.overflow = "";
    navigate({
      to: "/academic/dashboard/$subjectId/assessments/$assessmentId/result",
      params: { subjectId: session.subjectId, assessmentId: session.assessmentId },
      search: { attempt: attempt.attemptId },
    });
  }, [session, questions, responses, key, events, navigate]);

  // Auto-submit when the clock runs out.
  useEffect(() => {
    if (phase === "running" && limitSeconds > 0 && remaining === 0) submit();
  }, [phase, remaining, limitSeconds, submit]);

  const goNext = () => {
    if (!adaptive) {
      setIndex((i) => Math.min(questions.length - 1, i + 1));
      return;
    }
    if (index < served.length - 1) {
      setIndex(index + 1);
      return;
    }
    if (adaptiveDone) return;
    const next = selectNextQuestion(
      adaptive,
      adaptive.pool,
      served,
      adaptiveAnswers,
      estimate?.unit ?? 0.5,
      key,
    ) as AssessmentQuestion | null;
    if (!next) return;
    setServed((prev) => [...prev, next]);
    setIndex(served.length);
  };

  const start = (resume: boolean) => {
    if (resume) {
      const p = loadAssessmentProgress(key);
      if (p) {
        const restored =
          adaptive && p.servedIds?.length
            ? p.servedIds
                .map((id) => adaptive.pool.find((x) => x.id === id))
                .filter((x): x is AssessmentQuestion => !!x)
            : null;
        if (restored?.length) setServed(restored);
        setResponses(p.responses ?? {});
        setFlagged(p.flagged ?? []);
        setEvents(p.events ?? []);
        setIndex(Math.min(p.index ?? 0, (restored?.length ?? session.questions.length) - 1));
        startedAt.current = p.startedAt || Date.now();
      }
    } else {
      clearAssessmentProgress(key);
      setResponses({});
      setFlagged([]);
      setEvents([]);
      setIndex(0);
      if (adaptive) setServed(session.questions.slice(0, 1));
      startedAt.current = Date.now();
      // The paper is made once per attempt: save it now so a resume shows the same one.
      saveAssessmentProgress({
        key, startedAt: startedAt.current, responses: {}, flagged: [], index: 0,
        paper: adaptive ? undefined : session.questions,
      });
      // Opening the paper counts as seeing it (pinned questions are never counted).
      if (session.setId && !adaptive) recordSeen(CURRENT_STUDENT_ID, session.setId, session.questions);
    }
    setElapsed(0);
    setPhase("running");
  };

  const setResponse = (patch: Partial<ResponseMap[string]>) => {
    if (!q) return;
    setResponses((prev) => ({ ...prev, [q.id]: { ...prev[q.id], ...patch } }));
  };

  const pick = (optIndex: number) => {
    if (!q) return;
    setResponses((prev) => {
      const cur = prev[q.id]?.options ?? [];
      const options = q.multi
        ? cur.includes(optIndex)
          ? cur.filter((i) => i !== optIndex)
          : [...cur, optIndex]
        : [optIndex];
      return { ...prev, [q.id]: { ...prev[q.id], options } };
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

  const response = responses[q.id] ?? {};
  const last = adaptive ? adaptiveDone && index === questions.length - 1 : index === questions.length - 1;
  const highSeverity = events.filter((e) => EVENT_META[e.kind].severity === "high").length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="mx-auto max-w-6xl space-y-4 px-4 pb-16 pt-3 md:px-6">
        {/* Status bar */}
        <div className="sticky top-0 z-20 -mx-4 border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:mx-0 md:rounded-xl md:border">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-foreground">{session.title}</div>
              <div className="text-[11px] text-muted-foreground">
                {session.subjectCode} · {session.chapterName} · Question {index + 1}
                {adaptive ? ` of up to ${plannedTotal}` : ` of ${questions.length}`}
              </div>
            </div>
            {session.proctoring.camera && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold",
                  highSeverity
                    ? "bg-destructive/10 text-destructive"
                    : "bg-emerald-500/10 text-emerald-700",
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {highSeverity ? `${highSeverity} flag${highSeverity === 1 ? "" : "s"}` : "Proctoring on"}
              </span>
            )}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
                remaining <= 60 ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground",
              )}
            >
              {limitSeconds > 0 ? <Timer className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              {limitSeconds > 0 ? fmtClock(remaining) : fmtClock(elapsed)}
            </span>
            <span className="rounded-full border border-border px-3 py-1 text-xs font-medium tabular-nums text-muted-foreground">
              {answeredCount}/{questions.length} answered
            </span>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setExitOpen(true)}>
              <LogOut className="h-4 w-4" /> Exit
            </Button>
            <Button size="sm" onClick={submit}>
              Submit assessment
            </Button>
          </div>

          {/* Palette (fixed papers only — adaptive papers cannot look ahead). */}
          {adaptive ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" /> Adaptive
              </span>
              <span className="text-[11px] text-muted-foreground">
                Difficulty is tuned to your answers · confidence{" "}
                {Math.round(Math.max(0, Math.min(100, (1 - (estimate?.se ?? 1) / 1.2) * 100)))}%
              </span>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {questions.map((item, i) => {
                const done = hasResponse(item, responses);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Question ${i + 1}`}
                    className={cn(
                      "h-8 w-8 rounded-full text-[11px] font-semibold tabular-nums transition-all",
                      i === index
                        ? "bg-primary text-primary-foreground"
                        : done
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-muted text-muted-foreground hover:bg-muted/70",
                      flagged.includes(item.id) && "ring-2 ring-amber-500/60",
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {session.viva ? (
          <VivaStage
            viva={session.viva}
            q={q}
            index={index}
            total={questions.length}
            response={response}
            setResponse={setResponse}
            onPrevious={!adaptive && index > 0 ? () => setIndex((i) => Math.max(0, i - 1)) : undefined}
            onNext={goNext}
            onSubmit={submit}
            isLast={last}
          />
        ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_260px]">
          {/* Question + answer surface */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                Question {index + 1}
              </span>
              <Chip>{formatLabel[q.answerFormat]}</Chip>

              <Button
                size="sm"
                variant={flagged.includes(q.id) ? "default" : "ghost"}
                className="ml-auto h-7 gap-1.5 text-[11px]"
                onClick={() =>
                  setFlagged((f) => (f.includes(q.id) ? f.filter((x) => x !== q.id) : [...f, q.id]))
                }
              >
                <Flag className="h-3.5 w-3.5" /> {flagged.includes(q.id) ? "Flagged" : "Flag"}
              </Button>
            </div>

            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-foreground">
              {q.stem}
            </p>
            {q.media && <QuestionMedia media={q.media} className="mt-3" />}

            {q.answerFormat === "options" && (
              <OptionList question={q} given={response.options ?? []} revealed={false} onPick={pick} />
            )}
            {q.answerFormat === "short" && (
              <ShortAnswerInput value={response.text ?? ""} onChange={(text) => setResponse({ text })} />
            )}
            {q.answerFormat === "essay" && (
              <EssayAnswerInput
                question={q}
                value={response.text ?? ""}
                onChange={(text) => setResponse({ text })}
              />
            )}
            {q.answerFormat === "code" && (
              <CodeAnswerInput
                question={q}
                value={response.text ?? q.starterCode ?? ""}
                onChange={(text) => setResponse({ text })}
              />
            )}
            {q.answerFormat === "voice" && (
              <VoiceAnswerInput
                question={q}
                response={response}
                onChange={(next) => setResponses((prev) => ({ ...prev, [q.id]: next }))}
              />
            )}




            <div className="mt-5 flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={!!adaptive || index === 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
              >
                Previous
              </Button>
              {last ? (
                <Button size="sm" onClick={submit}>
                  Submit assessment
                </Button>
              ) : (
                <Button size="sm" onClick={goNext}>
                  Next question
                </Button>
              )}
            </div>
          </div>

          {/* Examiner + candidate rail */}
          <aside className="space-y-3 lg:sticky lg:top-24">
            <AvatarPresenter questionIndex={index} prompt={q.stem} />
            <CameraTile
              enabled={session.proctoring.camera}
              micEnabled={session.proctoring.microphone}
              className="aspect-[4/3]"
            />
            {events.length > 0 && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> {events.length} integrity event
                  {events.length === 1 ? "" : "s"}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Leaving the tab, losing focus and pasting content are recorded on your report.
                </p>
              </div>
            )}
          </aside>
        </div>
        )}
      </div>

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exit the assessment?</AlertDialogTitle>
            <AlertDialogDescription>
              Your answers are saved. You can resume this attempt from where you left off, as long
              as the window is still open.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep going</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                document.body.style.overflow = "";
                navigate({
                  to: "/academic/dashboard/$subjectId/assessments",
                  params: { subjectId: session.subjectId },
                });
              }}
            >
              Save &amp; exit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function IntroScreen({
  session,
  resumable,
  attemptsTaken,
  onStart,
}: {
  session: AssessmentSession;
  resumable: boolean;
  attemptsTaken: number;
  onStart: (resume: boolean) => void;
}) {
  const counts = session.questions.reduce<Record<string, number>>((acc, q) => {
    acc[q.answerFormat] = (acc[q.answerFormat] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
          {session.subjectCode} · {session.chapterName}
        </div>
        <h1 className="mt-1 text-2xl font-bold text-foreground">{session.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{session.instructions}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact label="Questions" value={session.adaptive ? `up to ${session.adaptive.length}` : session.questions.length} />
          <Fact label="Duration" value={`${session.durationMinutes} min`} />
          <Fact label="Total marks" value={session.totalMarks} />
          <Fact label="Pass mark" value={`${session.passMark}%`} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(counts).map(([f, n]) => (
            <Chip key={f}>
              {n} × {formatLabel[f as keyof typeof formatLabel]}
            </Chip>
          ))}
          {session.adaptive && (
            <Chip className="border-primary/40 text-primary">Adaptive (Elo + IRT)</Chip>
          )}
          {session.window && (
            <Chip>
              Due {session.window.closesAt.replace("T", " ")}
              {session.window.allowLate ? " · late allowed" : ""}
            </Chip>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> Proctoring
          </div>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            <li>Camera {session.proctoring.camera ? "on — preview only, nothing is uploaded" : "off"}</li>
            <li>Microphone {session.proctoring.microphone ? "on for spoken answers" : "off"}</li>
            <li>Tab switches and pasted content are recorded on your report</li>
            <li>Attempts used: {attemptsTaken} of {session.attemptsAllowed}</li>
          </ul>
        </div>
        <CameraTile
          enabled={session.proctoring.camera}
          micEnabled={session.proctoring.microphone}
          className="aspect-[4/3] w-full"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {/* One attempt in progress at a time: it must be finished before a new one starts. */}
        {resumable ? (
          <Button size="lg" onClick={() => onStart(true)}>
            Resume attempt in progress
          </Button>
        ) : (
          <Button size="lg" onClick={() => onStart(false)}>
            {attemptsTaken > 0 ? "Start a new attempt" : "Start assessment"}
          </Button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">{session.sourceLabel}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-lg font-bold tabular-nums text-foreground">{value}</div>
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
