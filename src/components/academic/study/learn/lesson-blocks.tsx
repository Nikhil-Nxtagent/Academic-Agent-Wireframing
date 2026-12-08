import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  HelpCircle,
  Info,
  Lightbulb,
  OctagonAlert,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CalloutTone, LessonBlock } from "../lessons/lesson-types";
import { DataExplorer } from "./interactive/data-explorer";
import { QueryPlayground } from "./interactive/query-playground";
import { FsVsDbms } from "./interactive/fs-vs-dbms";
import { StorageViewer } from "./interactive/storage-viewer";
import { QueryPipeline, TierSwitcher } from "./interactive/pipeline";
import { SqlExercise } from "./interactive/sql-exercise";

/** True while the lesson renders inside the full-screen focus overlay. */
export const LessonFocusContext = createContext(false);

/* --------------------------- inline formatting --------------------------- */
/** Supports **bold** and *italic* only — deliberately tiny. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
  return (
    <p className={className}>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**"))
          return (
            <strong key={i} className="font-semibold text-foreground">
              {p.slice(2, -2)}
            </strong>
          );
        if (p.startsWith("*") && p.endsWith("*"))
          return (
            <em key={i} className="italic text-foreground/90">
              {p.slice(1, -1)}
            </em>
          );
        return <span key={i}>{p}</span>;
      })}
    </p>
  );
}

/* -------------------------------- callout -------------------------------- */
const TONE: Record<
  CalloutTone,
  { Icon: typeof Info; wrap: string; icon: string; title: string }
> = {
  info: {
    Icon: Info,
    wrap: "border-sky-500/25 bg-sky-500/5",
    icon: "text-sky-600",
    title: "text-sky-700",
  },
  tip: {
    Icon: Lightbulb,
    wrap: "border-emerald-500/25 bg-emerald-500/5",
    icon: "text-emerald-600",
    title: "text-emerald-700",
  },
  warn: {
    Icon: AlertTriangle,
    wrap: "border-amber-500/30 bg-amber-500/5",
    icon: "text-amber-600",
    title: "text-amber-700",
  },
  danger: {
    Icon: OctagonAlert,
    wrap: "border-red-500/25 bg-red-500/5",
    icon: "text-red-600",
    title: "text-red-700",
  },
};

/* ------------------------------- checkpoint ------------------------------- */
function Checkpoint({
  block,
  selected,
  onSelect,
}: {
  block: Extract<LessonBlock, { kind: "checkpoint" }>;
  selected?: number;
  onSelect: (i: number) => void;
}) {
  const answered = typeof selected === "number";
  const correctIndex = block.options.findIndex((o) => o.correct);
  const gotIt = answered && selected === correctIndex;

  return (
    <div className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/[0.07] to-transparent p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-card px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
          <HelpCircle className="h-3 w-3" />
          Checkpoint
        </span>
        {answered && (
          <span
            className={cn(
              "text-[11px] font-medium",
              gotIt ? "text-emerald-600" : "text-amber-600",
            )}
          >
            {gotIt ? "Correct" : "Not quite — read the explanation"}
          </span>
        )}
      </div>
      <RichText
        text={block.question}
        className="mt-2 text-sm font-medium text-foreground"
      />
      <div className="mt-3 space-y-2">
        {block.options.map((opt, i) => {
          const isChosen = selected === i;
          const reveal = answered && (isChosen || i === correctIndex);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(i)}
              className={cn(
                "w-full rounded-lg border p-3 text-left transition-all",
                !answered && "border-border bg-background hover:border-primary/40 hover:bg-primary/5",
                answered && i === correctIndex && "border-emerald-500/40 bg-emerald-500/5",
                answered && isChosen && i !== correctIndex && "border-red-500/40 bg-red-500/5",
                answered && !reveal && "border-border/60 bg-muted/20 opacity-70",
              )}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold",
                    answered && i === correctIndex
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : answered && isChosen
                        ? "border-red-500 bg-red-500 text-white"
                        : "border-border text-muted-foreground",
                  )}
                >
                  {answered && i === correctIndex ? (
                    <Check className="h-3 w-3" />
                  ) : answered && isChosen ? (
                    <X className="h-3 w-3" />
                  ) : (
                    String.fromCharCode(65 + i)
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <RichText text={opt.text} className="text-sm text-foreground" />
                  {reveal && (
                    <RichText
                      text={opt.why}
                      className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
                    />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ block router ------------------------------ */
export function BlockRenderer({
  block,
  answer,
  onAnswer,
}: {
  block: LessonBlock;
  answer?: number;
  onAnswer: (checkpointId: string, i: number) => void;
}) {
  const focus = useContext(LessonFocusContext);
  switch (block.kind) {
    case "prose":
      return (
        <RichText
          text={block.text}
          className={cn(
            "leading-7 text-muted-foreground",
            focus ? "text-[15px] leading-8" : "text-[13.5px]",
          )}
        />
      );

    case "keyPoints":
      return (
        <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] to-transparent p-4">
          {block.title && (
            <div className="mb-2.5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              <Lightbulb className="h-3.5 w-3.5" />
              {block.title}
            </div>
          )}
          <ul className="space-y-2.5">
            {block.points.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                  <Check className="h-2.5 w-2.5" />
                </span>
                <RichText
                  text={p}
                  className={cn(
                    "text-foreground/90",
                    focus ? "text-[15px] leading-7" : "text-[13.5px] leading-6",
                  )}
                />
              </li>
            ))}
          </ul>
        </div>
      );

    case "diagram":
      return (
        <figure className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-primary/[0.03] to-transparent p-4">
          <div className="flex flex-wrap items-center gap-2">
            {block.flow.map((step, i) => (
              <span key={i} className="flex items-center gap-2">
                {step === "|" ? (
                  <span className="mx-1 h-6 w-px bg-primary/25" />
                ) : (
                  <span className="rounded-lg border border-primary/30 bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm">
                    {step}
                  </span>
                )}

                {i < block.flow.length - 1 && block.flow[i + 1] !== "|" && step !== "|" && (
                  <ArrowRight className="h-3.5 w-3.5 text-primary/60" />
                )}
              </span>
            ))}
          </div>
          {block.caption && (
            <figcaption className="mt-3 text-[11px] text-muted-foreground">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );

    case "table":
      return (
        <figure className="overflow-hidden rounded-xl border border-primary/20 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-primary/10">
                  {block.columns.map((c) => (
                    <th
                      key={c}
                      className="whitespace-nowrap px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-primary"
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr
                    key={ri}
                    className={cn(
                      "border-t border-border/70",
                      ri % 2 === 1 ? "bg-muted/25" : "bg-card",
                    )}
                  >

                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={cn(
                          "px-3 py-2.5 align-top text-xs leading-relaxed",
                          ci === 0
                            ? "font-medium text-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.caption && (
            <figcaption className="border-t border-border bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
              {block.caption}
            </figcaption>
          )}
        </figure>
      );

    case "callout": {
      const t = TONE[block.tone];
      return (
        <div className={cn("rounded-xl border p-4", t.wrap)}>
          <div className="flex items-start gap-3">
            <t.Icon className={cn("mt-0.5 h-4 w-4 shrink-0", t.icon)} />
            <div className="min-w-0 flex-1">
              <div className={cn("text-sm font-semibold", t.title)}>{block.title}</div>
              <RichText
                text={block.text}
                className="mt-1 text-xs leading-relaxed text-foreground/80"
              />
            </div>
          </div>
        </div>
      );
    }

    case "code":
      return (
        <figure className="overflow-hidden rounded-xl border border-border bg-foreground/95">
          {block.caption && (
            <figcaption className="border-b border-white/10 px-3 py-2 text-[11px] text-background/70">
              {block.caption}
            </figcaption>
          )}
          <pre className="overflow-x-auto px-4 py-3 text-[12px] leading-relaxed text-background">
            <code>{block.code}</code>
          </pre>
        </figure>
      );

    case "checkpoint":
      return (
        <Checkpoint
          block={block}
          selected={answer}
          onSelect={(i) => onAnswer(block.id, i)}
        />
      );

    case "reflection":
      return (
        <div className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">
            {block.title ?? "Think it through"}
          </div>
          <ol className="mt-2.5 space-y-2">
            {block.prompts.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-primary/10 text-[10px] font-semibold text-primary">
                  {i + 1}
                </span>
                <RichText text={p} className="text-sm leading-relaxed text-foreground/90" />
              </li>
            ))}
          </ol>
        </div>
      );

    case "interactive": {
      const acked = answer !== undefined;
      const onAck = () => onAnswer(block.id, 1);
      switch (block.variant) {
        case "dataExplorer":
          return <DataExplorer acked={acked} onAck={onAck} />;
        case "queryPlayground":
          return <QueryPlayground acked={acked} onAck={onAck} />;
        case "fsVsDbms":
          return <FsVsDbms acked={acked} onAck={onAck} />;
        case "storageViewer":
          return <StorageViewer acked={acked} onAck={onAck} />;
        case "queryPipeline":
          return <QueryPipeline acked={acked} onAck={onAck} />;
        case "tierSwitcher":
          return <TierSwitcher acked={acked} onAck={onAck} />;
        default:
          return null;
      }
    }

    case "exercise":
      return (
        <SqlExercise
          title={block.title}
          intro={block.intro}
          tableName={block.tableName}
          starterQuery={block.starterQuery}
          tasks={block.tasks}
          mode={block.mode}
          indexColumn={block.indexColumn}
          acked={answer !== undefined}
          onAck={() => onAnswer(block.id, 1)}
        />
      );

    default:
      return null;
  }
}

/* --------------------------- section visibility --------------------------- */
export function useSectionObserver(
  ids: string[],
  onRead: (id: string) => void,
  enabled: boolean,
) {
  const refs = useRef(new Map<string, HTMLElement>());
  const [active, setActive] = useState<string | null>(null);

  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) refs.current.set(id, el);
    else refs.current.delete(id);
  };

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.getAttribute("data-section-id");
          if (!id) continue;
          if (e.isIntersecting) {
            setActive(id);
            if (e.intersectionRatio > 0.35) onRead(id);
          }
        }
      },
      { threshold: [0.15, 0.35, 0.6], rootMargin: "-80px 0px -40% 0px" },
    );
    refs.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ids.join("|")]);

  return { register, active };
}
