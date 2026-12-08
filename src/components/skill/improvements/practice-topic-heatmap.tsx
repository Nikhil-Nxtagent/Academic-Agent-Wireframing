import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import type { ChapterPracticeRollup } from "./mock-data";

function bandClass(score: number) {
  if (score <= 0) return "bg-muted hover:bg-muted/80";
  if (score < 45) return "bg-destructive/70 hover:bg-destructive";
  if (score < 70) return "bg-amber-500/80 hover:bg-amber-500";
  return "bg-emerald-500/80 hover:bg-emerald-500";
}

function bandLabel(score: number) {
  if (score <= 0) return "Not attempted";
  if (score < 45) return "Needs work";
  if (score < 70) return "Developing";
  return "Strong";
}

export function PracticeTopicHeatmap({
  subjectId,
  chapters,
}: {
  subjectId: string;
  chapters: ChapterPracticeRollup[];
}) {
  const allTopics = chapters.flatMap((c) => c.topics);
  const attempted = allTopics.filter((t) => t.score > 0);
  const unattempted = allTopics.length - attempted.length;
  const strong = attempted.filter((t) => t.score >= 70).length;
  const developing = attempted.filter((t) => t.score >= 45 && t.score < 70).length;
  const needsWork = attempted.filter((t) => t.score < 45).length;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Topic heat map</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Attempt status and score band per topic. Click any cell to open the topic report.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <LegendDot className="bg-muted" label="Not attempted" />
          <LegendDot className="bg-destructive/70" label="< 45%" />
          <LegendDot className="bg-amber-500/80" label="45–69%" />
          <LegendDot className="bg-emerald-500/80" label="≥ 70%" />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
        <Chip>{attempted.length} attempted</Chip>
        <Chip>{unattempted} unattempted</Chip>
        <Chip tone="emerald">{strong} strong</Chip>
        <Chip tone="amber">{developing} developing</Chip>
        <Chip tone="red">{needsWork} needs work</Chip>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        {chapters.map((c) => (
          <div
            key={c.chapterId}
            className="flex flex-col gap-2 rounded-lg border border-border/60 bg-background/40 p-2.5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 sm:w-44 sm:shrink-0">
              <div className="truncate text-xs font-medium text-foreground">{c.name}</div>
              <div className="text-[10px] tabular-nums text-muted-foreground">
                {c.attempted}/{c.total} topics
                {c.avgScore > 0 ? ` · avg ${c.avgScore}%` : ""}
              </div>
            </div>
            <div className="flex min-w-[236px] flex-wrap gap-1">
              {c.topics.map((t) => (
                <Link
                  key={t.id}
                  to="/skill/improvements/practice/$subjectId/topic/$topicId"
                  params={{ subjectId, topicId: t.id }}
                  title={
                    t.score > 0
                      ? `${t.name} — ${t.score}% (${bandLabel(t.score)})`
                      : `${t.name} — Not attempted`
                  }
                  className={cn(
                    "h-5 w-5 rounded-[3px] transition-colors",
                    bandClass(t.score),
                  )}
                  aria-label={`${t.name}: ${t.score > 0 ? `${t.score}%` : "not attempted"}`}
                />
              ))}
              {c.topics.length === 0 && (
                <span className="text-[11px] text-muted-foreground">No topics</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("h-3 w-3 rounded-[3px]", className)} />
      {label}
    </span>
  );
}

function Chip({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: "emerald" | "amber" | "red";
}) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-700 bg-emerald-500/10"
      : tone === "amber"
        ? "text-amber-700 bg-amber-500/10"
        : tone === "red"
          ? "text-destructive bg-destructive/10"
          : "text-muted-foreground bg-muted";
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 font-medium tabular-nums",
        toneCls,
      )}
    >
      {children}
    </span>
  );
}
