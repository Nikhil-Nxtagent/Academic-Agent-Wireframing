import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  FileText,
  Maximize2,
  Minimize2,
  PanelRightOpen,
  RotateCcw,
  Timer,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import { getLesson } from "../lessons";
import { countCheckpoints, type Lesson } from "../lessons/lesson-types";
import { useAuthoredLesson } from "@/data/academic-bridge";

import { useLessonProgress } from "./lesson-progress";
import { LessonSelectionHost, LessonNotesButton } from "./lesson-selection";
import {
  BlockRenderer,
  LessonFocusContext,
  RichText,
  useSectionObserver,
} from "./lesson-blocks";


type Props = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  materialCount: number;
};

export function LessonPanel({
  subjectId,
  subjectName,
  chapterId,
  chapterName,
  topicId,
  topicName,
  materialCount,
}: Props) {
  // Admin-authored lessons (Operations portal) take precedence over code lessons.
  const authored = useAuthoredLesson(subjectId, topicId) as Lesson | null;
  const lesson = authored ?? getLesson(subjectId, topicId);

  const {
    open,
    close: closeTutor,
    registerDock,
    isOpen: tutorOpen,
    dockCollapsed,
    setDockCollapsed,
  } = useTutor();

  const ctx = {
    subjectId,
    subjectName,
    chapterId,
    chapterName,
    topicId,
    topicName,
  };

  const { progress, hydrated, markRead, answer, complete, reset } =
    useLessonProgress(subjectId, topicId);

  const sectionIds = useMemo(
    () => lesson?.sections.map((s) => s.id) ?? [],
    [lesson],
  );
  const { register, active } = useSectionObserver(
    sectionIds,
    markRead,
    Boolean(lesson) && hydrated,
  );

  // Focus (full-screen) mode
  const [focus, setFocus] = useState(false);

  // Esc / F to exit, lock body scroll while open — browser-only, so in useEffect.
  useEffect(() => {
    if (!focus) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "Escape" || (e.key.toLowerCase() === "f" && !typing)) {
        e.preventDefault();
        setFocus(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [focus]);

  // Reset focus when navigating to another topic.
  useEffect(() => {
    setFocus(false);
  }, [subjectId, topicId]);

  // Docked tutor (focus mode, wide screens only)
  const dockRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [condensed, setCondensed] = useState(false);

  useEffect(() => {
    if (!focus) {
      registerDock(null);
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => registerDock(mq.matches ? dockRef.current : null);
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      registerDock(null);
    };
  }, [focus, registerDock]);

  // Condense the focus header once the reader scrolls.
  useEffect(() => {
    if (!focus) {
      setCondensed(false);
      return;
    }
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => setCondensed(el.scrollTop > 24);
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [focus]);



  if (!lesson) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/60" />
        <div className="mt-3 text-sm font-medium text-foreground">
          No interactive lesson for this topic yet
        </div>
        <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
          Interactive lessons are being authored chapter by chapter. In the
          meantime, open the reading material or ask the AI Tutor to walk you
          through {topicName}.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/academic/dashboard/$subjectId/study/$topicId"
            params={{ subjectId, topicId }}
            search={{ view: "materials" as const }}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <FileText className="h-3.5 w-3.5" />
            Open materials
          </Link>
          <button
            type="button"
            onClick={() => open({ mode: "learn", context: ctx })}
            className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
          >
            <TutorIcon className="h-5 w-5" />
            Ask tutor to teach it
          </button>
        </div>
      </div>
    );
  }

  const totalCheckpoints = countCheckpoints(lesson);
  const answered = Object.keys(progress.answers).length;
  const readCount = progress.readSections.filter((id) =>
    sectionIds.includes(id),
  ).length;
  const totalUnits = sectionIds.length + totalCheckpoints;
  const donePct = totalUnits
    ? Math.min(100, Math.round(((readCount + answered) / totalUnits) * 100))
    : 0;
  const finished = donePct >= 100 || Boolean(progress.completedAt);

  const body = (
    <LessonFocusContext.Provider value={focus}>
      <LessonSelectionHost lesson={lesson} baseContext={ctx}>
      <div className="space-y-5">
        {focus ? (
          /* Slim focus bar */
          <div
            className={cn(
              "sticky -top-1 z-20 -mx-1 overflow-hidden rounded-full border border-border/60 bg-background/80 shadow-sm backdrop-blur-xl transition-all",
              condensed ? "px-3 py-1.5" : "px-3.5 py-2",
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(var(--primary) ${donePct * 3.6}deg, color-mix(in oklab, var(--primary) 12%, transparent) 0deg)`,
                }}
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-background text-[8px] font-bold tabular-nums text-primary">
                  {donePct}
                </span>
              </div>
              <div className="min-w-0 truncate text-[13px] font-semibold text-foreground">
                {lesson.title}
              </div>
              <div className="hidden h-1 flex-1 overflow-hidden rounded-full bg-muted sm:block">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-primary-glow transition-all duration-500"
                  style={{ width: `${donePct}%` }}
                />
              </div>
              <div
                className={cn(
                  "hidden items-center gap-1.5 text-[10px] tabular-nums text-muted-foreground transition-opacity md:flex",
                  condensed && "pointer-events-none opacity-0",
                )}
              >
                <span>
                  {readCount}/{sectionIds.length} sections
                </span>
                <span className="text-border">•</span>
                <span>
                  {answered}/{totalCheckpoints} checkpoints
                </span>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <LessonNotesButton lesson={lesson} baseContext={ctx} />
                <button
                  type="button"
                  onClick={() => {
                    if (tutorOpen && dockCollapsed) setDockCollapsed(false);
                    else if (tutorOpen) closeTutor();
                    else open({ mode: "learn", context: ctx });
                  }}
                  title="AI Tutor"
                  className="rounded-full p-0.5 transition-opacity hover:opacity-80"
                >
                  <TutorIcon className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={reset}
                  title="Reset lesson progress"
                  className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFocus(false)}
                  title="Exit focus mode (Esc)"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Sticky progress header */
          <div className="sticky top-0 z-10 -mx-1 overflow-hidden rounded-xl border border-primary/25 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <div className="bg-gradient-to-r from-primary/[0.10] to-transparent px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full"
                    style={{
                      background: `conic-gradient(var(--primary) ${donePct * 3.6}deg, color-mix(in oklab, var(--primary) 12%, transparent) 0deg)`,
                    }}
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-card text-[10px] font-bold tabular-nums text-primary">
                      {donePct}%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {lesson.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 font-medium">
                        <Timer className="h-3 w-3" />
                        {lesson.readingMin} min
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 font-medium tabular-nums">
                        {readCount}/{sectionIds.length} sections
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 font-medium tabular-nums">
                        {answered}/{totalCheckpoints} checkpoints
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFocus(true)}
                    title="Focus mode (F)"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    Enable Focus Mode
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    title="Reset lesson progress"
                    className="rounded-md border border-border bg-background p-1.5 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <LessonNotesButton lesson={lesson} baseContext={ctx} />
                </div>
              </div>
            </div>
            <div className="h-1 overflow-hidden bg-muted">
              <div
                className="h-full bg-gradient-to-r from-primary to-primary-glow transition-all duration-500"
                style={{ width: `${donePct}%` }}
              />
            </div>
          </div>
        )}


        {/* Intro + outcomes */}
        <section className="rounded-xl border border-border bg-gradient-to-br from-primary/[0.07] via-primary/[0.03] to-transparent p-5">
          <RichText
            text={lesson.intro}
            className={cn(
              "leading-relaxed text-foreground/90",
              focus ? "text-[15px]" : "text-sm",
            )}
          />
          <div className="mt-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              By the end you will be able to
            </div>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {lesson.outcomes.map((o, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span
                    className={cn(
                      "leading-relaxed text-foreground/85",
                      focus ? "text-[13px]" : "text-xs",
                    )}
                  >
                    {o}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Sections */}
        {lesson.sections.map((section, si) => {
          const isRead = progress.readSections.includes(section.id);
          const isActive = active === section.id;
          return (
            <section
              key={section.id}
              ref={register(section.id)}
              data-section-id={section.id}
              className={cn(
                "scroll-mt-24 rounded-xl border bg-card transition-all",
                focus ? "p-6 sm:p-8" : "p-5",
                isActive
                  ? "border-primary/40 shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_8%,transparent)]"
                  : "border-border",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold tabular-nums transition-colors",
                      isRead
                        ? "bg-emerald-500/15 text-emerald-700"
                        : isActive
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/10 text-primary",
                    )}
                  >
                    {si + 1}
                  </span>
                  <div className="min-w-0">
                    <h4
                      className={cn(
                        "font-semibold text-foreground",
                        focus ? "text-base" : "text-sm",
                      )}
                    >
                      {section.title}
                    </h4>
                    {section.summary && (
                      <p
                        className={cn(
                          "mt-0.5 leading-relaxed text-muted-foreground",
                          focus ? "text-[13px]" : "text-xs",
                        )}
                      >
                        {section.summary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isRead && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Read
                    </span>
                  )}
                  <button
                    type="button"
                    title="Ask the AI Tutor about this section"
                    onClick={() =>
                      open({
                        mode: "doubt",
                        context: ctx,
                        initialPrompt: `I'm reading "${section.title}" in ${topicName}. Can you explain it another way?`,
                      })
                    }
                    className="rounded-md p-1 transition-opacity hover:opacity-80"
                  >
                    <TutorIcon className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className={cn("mt-4", focus ? "space-y-5" : "space-y-4")}>
                {section.blocks.map((block) => (
                  <BlockRenderer
                    key={block.id}
                    block={block}
                    answer={progress.answers[block.id]}
                    onAnswer={answer}
                  />
                ))}
              </div>
            </section>
          );
        })}

        {/* Completion + handoff */}
        <section
          className={cn(
            "rounded-xl border p-5 transition-colors",
            finished
              ? "border-emerald-500/40 bg-emerald-500/5"
              : "border-border bg-muted/30",
          )}
        >
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                finished
                  ? "bg-emerald-500 text-white"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">
                {finished
                  ? `${topicName} — lesson complete`
                  : `Finish the lesson to unlock your next step`}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {lesson.wrapUp}
              </p>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <StepCard
                  step={1}
                  icon={<FileText className="h-3.5 w-3.5" />}
                  label="Additional materials"
                  hint={
                    materialCount
                      ? `${materialCount} item${materialCount === 1 ? "" : "s"}`
                      : "Nothing attached yet"
                  }
                  to={{ subjectId, topicId, view: "materials" as const }}
                />
                <StepCard
                  step={2}
                  icon={<Dumbbell className="h-3.5 w-3.5" />}
                  label="Practice"
                  hint="Apply what you just read"
                  to={{ subjectId, topicId, view: "practice" as const }}
                />
                <button
                  type="button"
                  onClick={() => open({ mode: "practice", context: ctx })}
                  className="flex flex-col gap-1 rounded-lg border border-primary/30 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    <span className="grid h-4 w-4 place-items-center rounded bg-primary/15">
                      3
                    </span>
                    With the tutor
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <TutorIcon className="h-5 w-5" />
                    Build a custom test
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Tuned to this topic
                  </span>
                </button>
                <Link
                  to="/academic/dashboard/$subjectId/assessments"
                  params={{ subjectId }}
                  search={{ focus: topicId }}
                  className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3 transition-colors hover:border-primary/40"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className="grid h-4 w-4 place-items-center rounded bg-muted">
                      4
                    </span>
                    Assessment
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <ClipboardList className="h-3.5 w-3.5" />
                    Take the assessment
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Graded, chapter level
                  </span>
                </Link>
              </div>

              {!finished && (
                <button
                  type="button"
                  onClick={complete}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark lesson as complete
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
      </LessonSelectionHost>
    </LessonFocusContext.Provider>
  );

  if (!focus) return body;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${lesson.title} — focus mode`}
      className="fixed inset-0 z-50 flex bg-background"
    >
      <div ref={scrollRef} className="h-full flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-4 sm:px-8 xl:max-w-5xl 2xl:max-w-6xl">
          {body}
        </div>
      </div>

      {/* Docked AI Tutor column (wide screens, right side) */}
      <aside
        className={cn(
          "relative hidden h-full shrink-0 overflow-hidden border-l border-border transition-[width] duration-300 lg:block",
          !tutorOpen
            ? "w-0 border-l-0"
            : dockCollapsed
              ? "w-14"
              : "w-[24rem] xl:w-[26rem] 2xl:w-[28rem]",
        )}
      >
        <div
          ref={dockRef}
          className="h-full w-[24rem] max-w-full overflow-hidden xl:w-[26rem] 2xl:w-[28rem]"
        />
        {tutorOpen && dockCollapsed && (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            title="Expand AI Tutor"
            className="absolute inset-0 flex w-14 flex-col items-center gap-3 bg-card/60 pt-4 transition-colors hover:bg-card"
          >
            <TutorIcon className="h-8 w-8" />
            <PanelRightOpen className="h-4 w-4 text-muted-foreground" />
          </button>
        )}
      </aside>
    </div>,

    document.body,
  );
}

function StepCard({
  step,
  icon,
  label,
  hint,
  to,
}: {
  step: number;
  icon: React.ReactNode;
  label: string;
  hint: string;
  to: { subjectId: string; topicId: string; view: "materials" | "practice" };
}) {
  return (
    <Link
      to="/academic/dashboard/$subjectId/study/$topicId"
      params={{ subjectId: to.subjectId, topicId: to.topicId }}
      search={{ view: to.view }}
      className="flex flex-col gap-1 rounded-lg border border-border bg-background p-3 transition-colors hover:border-primary/40"
    >
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="grid h-4 w-4 place-items-center rounded bg-muted">
          {step}
        </span>
        Next
      </span>
      <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        {icon}
        {label}
      </span>
      <span className="text-[11px] text-muted-foreground">{hint}</span>
    </Link>
  );
}
