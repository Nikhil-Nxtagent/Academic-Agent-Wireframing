import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Lightbulb,
  Shuffle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AcademicSubjectDetail } from "../subject-detail";
import { buildFlashcards, shuffleCards, type Flashcard } from "./flashcards-data";
import flashcardIcon from "@/assets/flashcard-icon.png.asset.json";
import { useAcademicSubjectOverride } from "@/data/academic-bridge";


export function FlashcardsSection({ detail }: { detail: AcademicSubjectDetail }) {
  const override = useAcademicSubjectOverride(detail.subject.id);
  const baseCards = useMemo(() => {
    const generated = buildFlashcards(detail);
    // Flashcards authored in the Operations Admin portal lead the deck.
    const authored: Flashcard[] = (override?.flashcards ?? []).map((f) => ({
      id: f.id,
      topicId: f.topicId ?? "",
      topicName:
        override?.chapters.flatMap((c) => c.topics).find((t) => t.id === f.topicId)?.name ?? "Subject",
      chapterName:
        override?.chapters.find((c) => c.topics.some((t) => t.id === f.topicId))?.name ?? "Configured",
      question: f.question,
      options: f.options,
      answerIndex: f.correctIndex,
      explanation: f.explanation,
    }));
    return [...authored, ...generated];
  }, [detail, override]);
  const [seed, setSeed] = useState(1);
  const cards = useMemo(() => shuffleCards(baseCards, seed), [baseCards, seed]);


  const subjectId = detail.subject.id;
  const storageKey = `flashcards:expanded:${subjectId}`;
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const v = window.localStorage.getItem(storageKey);
      if (v === "1") setExpanded(true);
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const setExpandedPersist = (next: boolean) => {
    setExpanded(next);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [attemptedCount, setAttemptedCount] = useState(0);

  const total = cards.length;
  const card = cards[index];
  const flipped = picked !== null;
  const progressPct = total > 0 ? ((index + (flipped ? 1 : 0)) / total) * 100 : 0;

  const chaptersCount = useMemo(() => {
    const s = new Set<string>();
    for (const c of cards) s.add(c.chapterName);
    return s.size;
  }, [cards]);

  const handlePick = (i: number) => {
    if (picked !== null || !card) return;
    setPicked(i);
    setAttemptedCount((n) => n + 1);
    if (i === card.answerIndex) setCorrectCount((n) => n + 1);
  };

  const goTo = (nextIdx: number) => {
    setLeaving(true);
    window.setTimeout(() => {
      setIndex(nextIdx);
      setPicked(null);
      setLeaving(false);
      setEntering(true);
      window.setTimeout(() => setEntering(false), 260);
    }, 220);
  };

  const handleNext = () => {
    if (total === 0) return;
    const nextIdx = index + 1 >= total ? 0 : index + 1;
    if (nextIdx === 0) setSeed((s) => s + 1);
    goTo(nextIdx);
  };

  const handlePrev = () => {
    if (total === 0) return;
    const prevIdx = index - 1 < 0 ? total - 1 : index - 1;
    goTo(prevIdx);
  };

  const handleShuffle = () => {
    setSeed((s) => s + 1);
    setIndex(0);
    setPicked(null);
    setCorrectCount(0);
    setAttemptedCount(0);
  };

  // Keyboard shortcuts (only when expanded)
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (!card) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const key = e.key.toLowerCase();
      if (!flipped && ["a", "b", "c", "d"].includes(key)) {
        const i = key.charCodeAt(0) - 97;
        if (i < card.options.length) handlePick(i);
      } else if (key === "arrowright" || (flipped && key === "enter")) {
        handleNext();
      } else if (key === "arrowleft") {
        handlePrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, card, flipped, index, total]);

  // Minimized card
  if (!expanded) {
    const hasCards = total > 0;
    return (
      <button
        type="button"
        onClick={() => hasCards && setExpandedPersist(true)}
        disabled={!hasCards}
        className={cn(
          "group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-border bg-gradient-to-r from-primary/5 via-card to-card p-4 text-left transition-all",
          hasCards
            ? "cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            : "cursor-not-allowed opacity-80",
        )}
      >
        <div className="shrink-0">
          <img src={flashcardIcon.url} alt="" className="h-28 w-28 object-contain" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Flashcards</h2>
            {hasCards && (
              <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                {total} cards
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {hasCards
              ? `Quick recall from ${chaptersCount} chapter${chaptersCount === 1 ? "" : "s"} you've practiced.`
              : "Practice a topic to unlock quick-recall flashcards."}
          </p>
          {hasCards && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                A–D to answer · → next
              </span>
              {attemptedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium tabular-nums text-emerald-700">
                  <Check className="h-3 w-3" /> Last: {correctCount}/{attemptedCount}
                </span>
              )}
            </div>
          )}
        </div>
        <div
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all",
            hasCards
              ? "bg-primary text-primary-foreground shadow-sm group-hover:opacity-90"
              : "bg-muted text-muted-foreground",
          )}
        >
          {hasCards ? "Start practice" : "Locked"}
          {hasCards && <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />}
        </div>
      </button>
    );
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="shrink-0">
            <img src={flashcardIcon.url} alt="" className="h-24 w-24 object-contain" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Flashcards</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Quick recall from topics you've practiced · press A–D to answer, → for next
            </p>
          </div>
        </div>
        {total > 0 && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium tabular-nums text-emerald-700">
              <Check className="h-3 w-3" />
              {correctCount}/{attemptedCount}
            </span>
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
              {index + 1} / {total}
            </span>
            <button
              type="button"
              onClick={() => setExpandedPersist(false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
            >
              <ChevronUp className="h-3 w-3" /> Minimize
            </button>
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Shuffle className="h-3 w-3" /> Shuffle
            </button>
          </div>
        )}
        {total === 0 && (
          <button
            type="button"
            onClick={() => setExpandedPersist(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
          >
            <ChevronUp className="h-3 w-3" /> Minimize
          </button>
        )}
      </div>

      {/* Progress bar */}
      {total > 0 && (
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {total === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Practice a topic to unlock flashcards for this subject.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 [perspective:1400px]">
            <div
              key={card.id}
              className={cn(
                "relative mx-auto w-full max-w-5xl transition-all duration-300 ease-out",
                leaving && "-translate-x-6 scale-[0.98] opacity-0",
                entering && "translate-x-6 scale-[0.98] opacity-0",
                !leaving && !entering && "translate-x-0 scale-100 opacity-100",
              )}
            >
              <div
                className={cn(
                  "relative w-full transition-transform duration-500 ease-in-out [transform-style:preserve-3d]",
                  flipped ? "[transform:rotateY(180deg)]" : "",
                )}
                style={{ minHeight: 480 }}
              >
                {/* Front */}
                <div className="absolute inset-0 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.15)] [backface-visibility:hidden]">
                  <div className="grid h-full grid-cols-1 items-stretch gap-6 md:grid-cols-2">
                    {/* Left: question + media slot */}
                    <div className="flex min-w-0 flex-col justify-center gap-4">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        {card.chapterName} · {card.topicName}
                      </span>
                      <div className="text-balance text-xl font-semibold leading-relaxed text-foreground md:text-2xl">
                        {card.question}
                      </div>
                    </div>

                    {/* Right: options */}
                    <div className="flex min-w-0 flex-col justify-center gap-2.5">
                      {card.options.map((opt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handlePick(i)}
                          className="group flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 text-left text-sm text-foreground transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:shadow-sm"
                        >
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-muted font-mono text-[11px] font-semibold uppercase text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                            {String.fromCharCode(65 + i)}
                          </span>
                          <span className="flex-1">{opt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Back */}
                <div className="absolute inset-0 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.15)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <BackFace card={card} picked={picked} />
                </div>
              </div>
            </div>
          </div>

          {/* Footer nav */}
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <DotPager total={total} index={index} onJump={(i) => goTo(i)} />
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </section>
  );
}


function DotPager({
  total,
  index,
  onJump,
}: {
  total: number;
  index: number;
  onJump: (i: number) => void;
}) {
  const maxDots = 10;
  if (total <= maxDots) {
    return (
      <div className="flex items-center gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onJump(i)}
            aria-label={`Go to card ${i + 1}`}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === index ? "w-6 bg-primary" : "w-1.5 bg-muted hover:bg-muted-foreground/40",
            )}
          />
        ))}
      </div>
    );
  }
  // Condensed: show current position over total
  const pct = ((index + 1) / total) * 100;
  return (
    <div className="flex items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
      <div className="relative h-1.5 w-40 overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span>
        {index + 1} / {total}
      </span>
    </div>
  );
}

function BackFace({ card, picked }: { card: Flashcard; picked: number | null }) {
  const correct = picked === card.answerIndex;
  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header row: pill + inline feedback */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          {card.chapterName} · {card.topicName}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
            correct
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
              : "border-destructive/30 bg-destructive/10 text-destructive",
          )}
        >
          {correct ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Correct — nice recall.
            </>
          ) : (
            <>
              <X className="h-3.5 w-3.5" />
              Not quite — review the answer.
            </>
          )}
        </span>
      </div>

      {/* Two-column: question left, options right */}
      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Left: question + media slot */}
        <div className="flex min-w-0 flex-col justify-center gap-3">
          <div className="text-base font-medium leading-relaxed text-foreground md:text-lg">
            {card.question}
          </div>
        </div>

        {/* Right: options */}
        <div className="flex min-w-0 flex-col gap-2">
          {card.options.map((opt, i) => {
            const isAnswer = i === card.answerIndex;
            const isPicked = i === picked;
            return (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
                  isAnswer && "border-emerald-500/50 bg-emerald-500/10 text-emerald-700",
                  !isAnswer && isPicked &&
                    "border-destructive/50 bg-destructive/10 text-destructive",
                  !isAnswer && !isPicked && "border-border bg-card text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "grid h-6 w-6 shrink-0 place-items-center rounded-md border font-mono text-[11px] font-semibold uppercase",
                    isAnswer && "border-emerald-500/50 bg-emerald-500/20",
                    !isAnswer && isPicked && "border-destructive/50 bg-destructive/20",
                    !isAnswer && !isPicked && "border-border bg-muted",
                  )}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{opt}</span>
                {isAnswer && <Check className="h-4 w-4 text-emerald-600" />}
                {!isAnswer && isPicked && <X className="h-4 w-4 text-destructive" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Why panel — full width below */}
      <aside className="overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-muted/40 to-transparent p-4">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700">
          <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
          Why this answer
        </div>
        <p className="text-[13px] leading-relaxed text-foreground/90 md:text-sm">
          {card.explanation}
        </p>
      </aside>
    </div>
  );
}
