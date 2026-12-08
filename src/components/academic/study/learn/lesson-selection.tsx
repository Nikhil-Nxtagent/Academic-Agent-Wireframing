import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { TutorContext } from "@/components/academic/tutor/mock-tutor";
import { Highlighter, Sparkles, Trash2, CornerUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { SelectionBar, type SelectionAnchor } from "../viewer/selection-bar";
import { useHighlights } from "../viewer/highlights";
import {
  paintLessonHighlights,
  scrollToLessonHighlight,
} from "./lesson-highlight-paint";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import type { Lesson } from "../lessons/lesson-types";

/** Flatten a lesson into plain text for tutor grounding. */
export function lessonToText(lesson: Lesson): string {
  const lines: string[] = [
    `Lesson: ${lesson.title}`,
    `Intro: ${lesson.intro}`,
    `Outcomes: ${lesson.outcomes.join("; ")}`,
  ];
  for (const s of lesson.sections) {
    lines.push(`\n## ${s.title}${s.summary ? ` — ${s.summary}` : ""}`);
    for (const b of s.blocks) {
      switch (b.kind) {
        case "prose":
          lines.push(b.text);
          break;
        case "keyPoints":
          lines.push(b.points.map((p) => `- ${p}`).join("\n"));
          break;
        case "callout":
          lines.push(`${b.title}: ${b.text}`);
          break;
        case "table":
          lines.push(
            [b.columns.join(" | "), ...b.rows.map((r) => r.join(" | "))].join(
              "\n",
            ),
          );
          break;
        case "code":
          lines.push(`\`\`\`${b.language ?? ""}\n${b.code}\n\`\`\``);
          break;
        case "checkpoint":
          lines.push(
            `Checkpoint: ${b.question} (correct: ${
              b.options.find((o) => o.correct)?.text ?? "n/a"
            })`,
          );
          break;
        case "reflection":
          lines.push(`Reflection: ${b.prompts.join(" / ")}`);
          break;
        case "diagram":
          lines.push(`Diagram: ${b.flow.join(" → ")}`);
          break;
        default:
          break;
      }
    }
  }
  return lines.join("\n");
}

/**
 * Lets anything nested inside the lesson (e.g. a Try-it widget) build a tutor
 * context that already carries the lesson grounding.
 */
const LessonTutorCtx = createContext<
  ((selection?: string) => TutorContext) | null
>(null);

/** The reading column DOM node, so the notes dialog can jump to a highlight. */
const LessonHostCtx = createContext<HTMLElement | null>(null);

/** Returns a builder for lesson-grounded tutor context; empty outside a lesson. */
export function useLessonTutorContext(): (selection?: string) => TutorContext {
  const fn = useContext(LessonTutorCtx);
  return fn ?? (() => ({}));
}

/**
 * Wraps the lesson reading column: text selection raises the same
 * Ask-Tutor floating bar used on materials, plus per-lesson saved notes.
 */
export function LessonSelectionHost({
  lesson,
  baseContext,
  children,
}: {
  lesson: Lesson;
  baseContext: {
    subjectId: string;
    subjectName: string;
    chapterId: string;
    chapterName: string;
    topicId: string;
    topicName: string;
  };
  children: React.ReactNode;
}) {
  const { open } = useTutor();
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [sel, setSel] = useState<SelectionAnchor | null>(null);
  /** True while a press is happening on the floating bar itself. */
  const onBarRef = useRef(false);
  const highlights = useHighlights(`lesson:${lesson.subjectId}:${lesson.topicId}`);
  const lessonTextRef = useRef<string>("");
  lessonTextRef.current = lessonToText(lesson);

  // Paint saved notes back onto the page as highlighter marks.
  useEffect(() => {
    if (!host) return;
    const paint = () => paintLessonHighlights(host, highlights.items);
    const raf = window.requestAnimationFrame(paint);
    const timer = window.setTimeout(paint, 250);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [host, highlights.items]);

  useEffect(() => {
    if (!host) return;
    let timer = 0;

    const sync = () => {
      // A press on the floating bar must never dismiss it.
      if (onBarRef.current) return;
      const s = window.getSelection();
      if (!s || s.isCollapsed) {
        setSel(null);
        return;
      }
      const text = s.toString().trim();
      if (text.length < 3) {
        setSel(null);
        return;
      }
      const range = s.rangeCount ? s.getRangeAt(0) : null;
      if (!range || !host.contains(range.commonAncestorContainer)) {
        setSel(null);
        return;
      }
      const hostBox = host.getBoundingClientRect();
      const box = range.getBoundingClientRect();
      // Flip under the selection when the bar would sit behind the sticky bar.
      const flip = box.top < 96;
      setSel({
        x: box.left + box.width / 2 - hostBox.left,
        y: (flip ? box.bottom : box.top) - hostBox.top,
        text,
        below: flip,
      });
    };

    const schedule = () => {
      window.clearTimeout(timer);
      // Let the browser settle the selection first.
      timer = window.setTimeout(sync, 30);
    };

    const onDown = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-selection-bar]")) {
        onBarRef.current = true;
        return;
      }
      onBarRef.current = false;
      setSel(null);
    };
    const onUp = () => {
      onBarRef.current = false;
      schedule();
    };

    // Listen on the document: a drag can end outside the host element.
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("keyup", schedule);
    document.addEventListener("mousedown", onDown, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("keyup", schedule);
      document.removeEventListener("mousedown", onDown, true);
    };
  }, [host]);

  const sectionOfSelection = useCallback((): string | undefined => {
    const s = window.getSelection();
    if (!s || s.rangeCount === 0) return undefined;
    const el =
      s.getRangeAt(0).commonAncestorContainer instanceof Element
        ? (s.getRangeAt(0).commonAncestorContainer as Element)
        : s.getRangeAt(0).commonAncestorContainer.parentElement;
    const sectionEl = el?.closest("[data-section-id]");
    const id = sectionEl?.getAttribute("data-section-id");
    return lesson.sections.find((x) => x.id === id)?.title;
  }, [lesson]);

  const tutorContext = useCallback(
    (selection?: string): TutorContext => ({
      ...baseContext,
      lessonId: `${lesson.subjectId}:${lesson.topicId}`,
      lessonTitle: lesson.title,
      sectionTitle: sectionOfSelection(),
      lessonText: lessonTextRef.current,
      ...(selection ? { selection } : {}),
    }),
    [baseContext, lesson, sectionOfSelection],
  );

  const widgetContext = useCallback(
    (selection?: string): TutorContext => ({
      ...baseContext,
      lessonId: `${lesson.subjectId}:${lesson.topicId}`,
      lessonTitle: lesson.title,
      lessonText: lessonTextRef.current,
      ...(selection ? { selection } : {}),
    }),
    [baseContext, lesson],
  );
  const provided = useMemo(() => widgetContext, [widgetContext]);

  return (
    <LessonTutorCtx.Provider value={provided}>
      <LessonHostCtx.Provider value={host}>
        <div ref={setHost} className="relative">
          {children}

          {sel && (
            <div data-selection-bar="">
              <SelectionBar
                pos={sel}
                below={sel.below}
                onAsk={() => {
                  open({
                    mode: "doubt",
                    context: tutorContext(sel.text),
                    initialPrompt: `About the part I highlighted — "${sel.text.slice(0, 140)}${sel.text.length > 140 ? "…" : ""}" — can you explain it?`,
                    autoSend: true,
                  });
                  setSel(null);
                  window.getSelection()?.removeAllRanges();
                }}
                onExplain={() => {
                  open({
                    mode: "learn",
                    context: tutorContext(sel.text),
                    initialPrompt: `Explain this simply, like I'm new to it: "${sel.text.slice(0, 180)}${sel.text.length > 180 ? "…" : ""}"`,
                    autoSend: true,
                  });
                  setSel(null);
                  window.getSelection()?.removeAllRanges();
                }}
                onSave={() => {
                  highlights.add({ text: sel.text });
                  setSel(null);
                  window.getSelection()?.removeAllRanges();
                }}
              />
            </div>
          )}
        </div>
      </LessonHostCtx.Provider>
    </LessonTutorCtx.Provider>
  );
}

type LessonBaseContext = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
};

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * Saved-notes button for a lesson. Opens a roomy dialog listing every saved
 * note, with Ask Tutor / Explain simply / jump-to-highlight actions and the
 * same select-to-ask bar used on document materials.
 */
export function LessonNotesButton({
  lesson,
  baseContext,
}: {
  lesson: Lesson;
  baseContext: LessonBaseContext;
}) {
  const { open } = useTutor();
  const [notesOpen, setNotesOpen] = useState(false);
  const host = useContext(LessonHostCtx);
  const highlights = useHighlights(`lesson:${lesson.subjectId}:${lesson.topicId}`);
  const lessonText = useMemo(() => lessonToText(lesson), [lesson]);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<SelectionAnchor | null>(null);

  const tutorContext = useCallback(
    (selection?: string): TutorContext => ({
      ...baseContext,
      lessonId: `${lesson.subjectId}:${lesson.topicId}`,
      lessonTitle: lesson.title,
      lessonText,
      ...(selection ? { selection } : {}),
    }),
    [baseContext, lesson, lessonText],
  );

  function ask(text: string, explain?: boolean) {
    setNotesOpen(false);
    open({
      mode: explain ? "learn" : "doubt",
      context: tutorContext(text),
      initialPrompt: explain
        ? `Explain this simply, like I'm new to it: "${text.slice(0, 180)}${text.length > 180 ? "…" : ""}"`
        : `I saved this note earlier: "${text.slice(0, 180)}${text.length > 180 ? "…" : ""}" — let's discuss it.`,
      autoSend: true,
    });
  }

  function handleMouseUp() {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (!text || !bodyRef.current || !sel || sel.rangeCount === 0)
      return setPos(null);
    if (!bodyRef.current.contains(sel.anchorNode)) return setPos(null);
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const bodyRect = bodyRef.current.getBoundingClientRect();
    setPos({
      x: rect.left - bodyRect.left + rect.width / 2,
      y: rect.top - bodyRect.top - 6,
      text,
    });
  }

  function clearSel() {
    setPos(null);
    window.getSelection()?.removeAllRanges();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setNotesOpen(true)}
        title="Your highlighted notes"
        className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-amber-400/60 hover:text-amber-600"
      >
        <Highlighter className="h-3.5 w-3.5" />
        Notes
        {highlights.items.length > 0 && (
          <span className="rounded-full bg-amber-500/15 px-1 font-bold text-amber-700">
            {highlights.items.length}
          </span>
        )}
      </button>

      <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">
              Highlighted notes — {lesson.title}
            </DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-[11px] text-muted-foreground">
            Select any text here to ask the Tutor, or save it as a new note.
          </p>

          <div
            ref={bodyRef}
            onMouseUp={handleMouseUp}
            className="relative max-h-[62vh] space-y-2 overflow-y-auto pr-1"
          >
            {highlights.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                <Highlighter className="mx-auto mb-2 h-5 w-5 text-amber-500/70" />
                <p className="text-xs text-muted-foreground">
                  Select any text in the lesson and choose “Save as note”. It
                  gets highlighted on the page and listed here.
                </p>
              </div>
            ) : (
              highlights.items.map((h) => (
                <div
                  key={h.id}
                  className="group rounded-xl border border-border/70 bg-muted/25 p-3 transition-colors hover:border-amber-400/50 hover:bg-amber-500/[0.04]"
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <p className="select-text text-[13px] leading-relaxed text-foreground/90">
                      {h.text}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center gap-1 pl-3.5">
                    <span className="text-[10px] text-muted-foreground">
                      {relativeTime(h.createdAt)}
                    </span>
                    <span className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => ask(h.text)}
                        className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <TutorIcon className="h-3.5 w-3.5" />
                        Ask Tutor
                      </button>
                      <button
                        type="button"
                        onClick={() => ask(h.text, true)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        Explain simply
                      </button>
                      <button
                        type="button"
                        title="Jump to this highlight"
                        onClick={() => {
                          setNotesOpen(false);
                          window.setTimeout(
                            () => scrollToLessonHighlight(host, h.id),
                            180,
                          );
                        }}
                        className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <CornerUpRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => highlights.remove(h.id)}
                        aria-label="Delete note"
                        className="rounded-full p-1.5 text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </div>
                </div>
              ))
            )}

            {pos && (
              <div data-selection-bar="">
                <SelectionBar
                  pos={pos}
                  onAsk={() => {
                    const t = pos.text;
                    clearSel();
                    ask(t);
                  }}
                  onExplain={() => {
                    const t = pos.text;
                    clearSel();
                    ask(t, true);
                  }}
                  onSave={() => {
                    highlights.add({ text: pos.text });
                    clearSel();
                  }}
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
