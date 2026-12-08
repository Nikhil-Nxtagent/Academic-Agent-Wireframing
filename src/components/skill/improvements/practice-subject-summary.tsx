import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getSubjectPracticeRollup,
  type ChapterPracticeRollup,
} from "./mock-data";
import { PracticeTopicHeatmap } from "./practice-topic-heatmap";

export function PracticeSubjectSummary({ subjectId }: { subjectId: string }) {
  const rollup = getSubjectPracticeRollup(subjectId);
  if (!rollup) {
    return <div className="text-sm text-muted-foreground">Subject not found.</div>;
  }

  const coverage =
    rollup.totalTopics > 0
      ? Math.round((rollup.attemptedTopics / rollup.totalTopics) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <Link
        to="/skill/improvements/practice"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to subjects
      </Link>

      <header
        className="relative overflow-hidden rounded-2xl p-8 text-primary-foreground shadow-[var(--shadow-glow)]"
        style={{ background: "var(--gradient-primary)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 80% at 0% 0%, color-mix(in oklch, white 18%, transparent) 0%, transparent 55%)",
          }}
        />
        <div className="relative z-10">
          <div className="text-xs uppercase tracking-wider text-primary-foreground/80">
            My Practice
          </div>
          <h1 className="mt-1 text-2xl font-bold">{rollup.name}</h1>
          <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">
            {rollup.description}
          </p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Chapters"
          value={`${rollup.completedChapters}/${rollup.totalChapters}`}
        />
        <Kpi
          label="Topics attempted"
          value={`${rollup.attemptedTopics}/${rollup.totalTopics}`}
          hint={`${coverage}% coverage`}
        />
        <Kpi
          label="Avg score"
          value={rollup.avgScore ? `${rollup.avgScore}%` : "—"}
        />
        <Kpi label="Weak topics" value={rollup.weakCount} tone="warn" />
      </div>

      <PracticeTopicHeatmap subjectId={subjectId} chapters={rollup.chapters} />

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Chapters</h2>
        <div className="space-y-3">
          {rollup.chapters.map((c) => (
            <ChapterRow key={c.chapterId} chapter={c} subjectId={subjectId} />
          ))}
        </div>
      </section>
    </div>
  );
}

function ChapterRow({
  chapter,
  subjectId,
}: {
  chapter: ChapterPracticeRollup;
  subjectId: string;
}) {
  const [open, setOpen] = useState(false);
  const coverage =
    chapter.total > 0 ? Math.round((chapter.attempted / chapter.total) * 100) : 0;
  const avgBand = scoreBand(chapter.avgScore);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 p-4 text-left"
      >
        <div className="mt-0.5 text-muted-foreground">
          {open ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-foreground">{chapter.name}</div>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                {chapter.description}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-lg font-bold tabular-nums text-foreground">
                {chapter.avgScore ? `${chapter.avgScore}%` : "—"}
              </span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                  avgBand.cls,
                )}
              >
                {avgBand.label}
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${coverage}%` }}
              />
            </div>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {chapter.attempted}/{chapter.total} topics
            </span>
          </div>
        </div>
      </button>

      {open && (
        <div className="border-t border-border/60 px-4 py-3">
          {chapter.topics.length === 0 ? (
            <div className="text-xs text-muted-foreground">No topics in this chapter.</div>
          ) : (
            <div className="space-y-2">
              {chapter.topics.map((t) => {
                const b = scoreBand(t.score);
                return (
                  <Link
                    key={t.id}
                    to="/skill/improvements/practice/$subjectId/topic/$topicId"
                    params={{ subjectId, topicId: t.id }}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/40 p-2.5 transition-colors hover:border-primary/40 hover:bg-background/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-foreground">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t.score > 0
                          ? `Last score: ${t.score}% · View report`
                          : "Not attempted yet"}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
                        b.cls,
                      )}
                    >
                      {t.score > 0 ? `${t.score}%` : b.label}
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function scoreBand(n: number) {
  if (n >= 70) return { label: "Strong", cls: "text-emerald-600 bg-emerald-500/10" };
  if (n >= 45) return { label: "Developing", cls: "text-amber-600 bg-amber-500/10" };
  if (n > 0) return { label: "Needs work", cls: "text-destructive bg-destructive/10" };
  return { label: "Not attempted", cls: "text-muted-foreground bg-muted" };
}

function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "warn";
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-2xl font-bold tabular-nums",
          tone === "warn" && typeof value === "number" && value > 0
            ? "text-destructive"
            : "text-foreground",
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}
