import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Target,
  Trophy,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  getAcademicSubjectDetail,
  type AcademicChapter,
  type AcademicTopic,
  type PracticeItem,
} from "@/components/academic/subject-detail";
import { AcademicSubjectBloomRadar } from "@/components/academic/subject-bloom-radar";
import { FlashcardsSection } from "@/components/academic/dashboard/flashcards-section";
import { CustomPracticeSection } from "@/components/academic/dashboard/custom-practice-section";
import { WeakTopicsDialog } from "@/components/academic/dashboard/weak-topics-dialog";
import {
  bandClass,
  scoreBand,
} from "@/components/academic/subject-shared";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

function topicPracticeStats(topic: AcademicTopic, items: PracticeItem[]) {
  const sets = items.filter((p) => p.topicId === topic.id);
  const attempted = sets.filter((p) => p.attemptedAt);
  const scores = attempted.map((p) => p.lastScore).filter((s) => s > 0);
  const avg = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;
  const best = scores.length ? Math.max(...scores) : 0;
  const last = attempted.length ? attempted[attempted.length - 1].lastScore : 0;
  return { total: sets.length, attempted: attempted.length, avg, best, last };
}


export const Route = createFileRoute("/academic/dashboard/$subjectId/")({
  component: DashboardTab,
});

function DashboardTab() {
  const { subjectId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  const [weakOpen, setWeakOpen] = useState(false);
  if (!detail) return null;

  const { chapters } = detail;
  const coverage =
    detail.totalTopics > 0
      ? Math.round((detail.attemptedTopics / detail.totalTopics) * 100)
      : 0;

  const attempted = chapters.flatMap((c) => c.topics).filter((t) => t.score > 0);
  const unattempted = detail.totalTopics - attempted.length;
  const strong = attempted.filter((t) => t.score >= 70).length;
  const developing = attempted.filter((t) => t.score >= 45 && t.score < 70).length;
  const needsWork = attempted.filter((t) => t.score < 45).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Chapters"
          value={`${detail.completedChapters}`}
          unit={`/${detail.totalChapters}`}
          hint={`${detail.totalChapters - detail.completedChapters} to complete`}
          icon={<BookOpen className="h-4 w-4" />}
          accent="indigo"
        />
        <KpiCard
          label="Topics attempted"
          value={`${detail.attemptedTopics}`}
          unit={`/${detail.totalTopics}`}
          hint={`${coverage}% coverage`}
          icon={<Target className="h-4 w-4" />}
          accent="emerald"
          progress={coverage}
        />
        <KpiCard
          label="Avg score"
          value={detail.avgScore ? `${detail.avgScore}` : "—"}
          unit={detail.avgScore ? "%" : ""}
          hint={
            detail.avgScore >= 70
              ? "Strong performance"
              : detail.avgScore >= 45
                ? "Developing — keep pushing"
                : detail.avgScore > 0
                  ? "Focus on weak topics"
                  : "No attempts yet"
          }
          icon={<Trophy className="h-4 w-4" />}
          accent={
            detail.avgScore >= 70
              ? "emerald"
              : detail.avgScore >= 45
                ? "amber"
                : detail.avgScore > 0
                  ? "rose"
                  : "muted"
          }
        />
        <KpiCard
          label="Weak topics"
          value={`${detail.weakCount}`}
          hint={detail.weakCount > 0 ? "Click to review & fix" : "All clear"}
          icon={<AlertTriangle className="h-4 w-4" />}
          accent={detail.weakCount > 0 ? "rose" : "emerald"}
          onClick={detail.weakCount > 0 ? () => setWeakOpen(true) : undefined}
          actionLabel={detail.weakCount > 0 ? "View weak topics →" : undefined}
        />
      </div>

      <WeakTopicsDialog
        open={weakOpen}
        onOpenChange={setWeakOpen}
        subjectId={subjectId}
        detail={detail}
      />

      <FlashcardsSection detail={detail} />

      <CustomPracticeSection detail={detail} />

      <section className="rounded-2xl border border-border bg-card p-5">

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Topic heat map</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Attempt status and score band per topic. Hover any cell to see the topic and score.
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

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {chapters.map((c) => (
            <ChapterHeatCard
              key={c.id}
              subjectId={subjectId}
              chapter={c}
              practiceItems={detail.practiceItems}
            />
          ))}
        </div>
      </section>

      <AcademicSubjectBloomRadar subjectId={subjectId} />
    </div>
  );
}




type KpiAccent = "indigo" | "emerald" | "amber" | "rose" | "muted";

function KpiCard({
  label,
  value,
  unit,
  hint,
  icon,
  accent,
  progress,
  onClick,
  actionLabel,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  icon: React.ReactNode;
  accent: KpiAccent;
  progress?: number;
  onClick?: () => void;
  actionLabel?: string;
}) {
  const accentMap: Record<
    KpiAccent,
    { chip: string; bar: string; ring: string; glow: string }
  > = {
    indigo: {
      chip: "bg-indigo-500/10 text-indigo-600 ring-indigo-500/20",
      bar: "bg-indigo-500",
      ring: "hover:ring-indigo-500/20",
      glow: "from-indigo-500/[0.06]",
    },
    emerald: {
      chip: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20",
      bar: "bg-emerald-500",
      ring: "hover:ring-emerald-500/20",
      glow: "from-emerald-500/[0.06]",
    },
    amber: {
      chip: "bg-amber-500/10 text-amber-600 ring-amber-500/20",
      bar: "bg-amber-500",
      ring: "hover:ring-amber-500/20",
      glow: "from-amber-500/[0.06]",
    },
    rose: {
      chip: "bg-destructive/10 text-destructive ring-destructive/20",
      bar: "bg-destructive",
      ring: "hover:ring-destructive/20",
      glow: "from-destructive/[0.06]",
    },
    muted: {
      chip: "bg-muted text-muted-foreground ring-border",
      bar: "bg-muted-foreground",
      ring: "hover:ring-border",
      glow: "from-muted/40",
    },
  };
  const a = accentMap[accent];
  const isButton = typeof onClick === "function";
  const Comp = isButton ? "button" : "div";
  return (
    <Comp
      {...(isButton ? { type: "button" as const, onClick } : {})}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md hover:ring-1",
        a.ring,
        isButton && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent opacity-70",
          a.glow,
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-semibold tabular-nums text-foreground">
              {value}
            </span>
            {unit && (
              <span className="text-sm font-medium text-muted-foreground">
                {unit}
              </span>
            )}
          </div>
          {hint && (
            <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>
          )}
          {actionLabel && (
            <div className="mt-2 text-[11px] font-semibold text-primary opacity-80 transition-opacity group-hover:opacity-100">
              {actionLabel}
            </div>
          )}
        </div>
        <div
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 transition-transform group-hover:scale-105",
            a.chip,
          )}
        >
          {icon}
        </div>
      </div>
      {typeof progress === "number" && (
        <div className="relative mt-3 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all", a.bar)}
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </Comp>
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

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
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
    <span className={cn("rounded-full px-2 py-0.5 font-medium tabular-nums", toneCls)}>
      {children}
    </span>
  );
}

function cardSpanClass(n: number) {
  if (n > 10) return "sm:col-span-2 lg:col-span-2 xl:col-span-2";
  return "";
}

function pageSizeFor(n: number) {
  return n > 10 ? 30 : 20;
}


function ChapterHeatCard({
  subjectId,
  chapter,
  practiceItems,
}: {
  subjectId: string;
  chapter: AcademicChapter;
  practiceItems: PracticeItem[];
}) {
  const [page, setPage] = useState(0);
  const total = chapter.topics.length;
  const pageSize = pageSizeFor(total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const paginated = total > pageSize;
  const visible = paginated
    ? chapter.topics.slice(page * pageSize, page * pageSize + pageSize)
    : chapter.topics;


  const attempted = chapter.topics.filter((t) => t.score > 0);
  const strong = attempted.filter((t) => t.score >= 70).length;
  const developing = attempted.filter((t) => t.score >= 45 && t.score < 70).length;
  const needsWork = attempted.filter((t) => t.score < 45).length;

  return (
    <div
      className={cn(
        "flex min-h-[168px] flex-col gap-2.5 rounded-xl border border-border/60 bg-background/40 p-3",
        cardSpanClass(total),
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-foreground">
            {chapter.name}
          </div>
          <div className="text-[10px] tabular-nums text-muted-foreground">
            {chapter.attempted}/{chapter.total} topics
            {chapter.avgScore > 0 ? ` · avg ${chapter.avgScore}%` : ""}
          </div>
        </div>
        {attempted.length > 0 && (
          <div className="flex shrink-0 items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
            {strong > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/80" />
                {strong}
              </span>
            )}
            {developing > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500/80" />
                {developing}
              </span>
            )}
            {needsWork > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-destructive/70" />
                {needsWork}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-wrap content-start gap-1.5">
        {visible.map((t) => {
          const ts = topicPracticeStats(t, practiceItems);
          const b = scoreBand(t.score);
          return (
            <HoverCard key={t.id} openDelay={120} closeDelay={60}>
              <HoverCardTrigger asChild>
                <Link
                  to="/academic/dashboard/$subjectId/study/$topicId"
                  params={{ subjectId, topicId: t.id }}
                  search={{ view: "learn" as const }}
                  className={cn(
                    "block h-7 w-7 shrink-0 rounded-[4px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                    bandClass(t.score),
                  )}
                  aria-label={`${t.name}: ${t.score > 0 ? `${t.score}%` : "not attempted"}`}
                />
              </HoverCardTrigger>
              <HoverCardContent side="top" align="center" className="w-72 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {t.name}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {chapter.name}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                      b.cls,
                    )}
                  >
                    {b.label}
                  </span>
                </div>

                <div className="mt-2.5 flex items-baseline justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Topic score
                  </span>
                  <span className="text-base font-bold tabular-nums text-foreground">
                    {t.score > 0 ? `${t.score}%` : "—"}
                  </span>
                </div>

                {ts.total === 0 ? (
                  <div className="mt-2.5 text-[11px] text-muted-foreground">
                    No practice sets available for this topic yet.
                  </div>
                ) : ts.attempted === 0 ? (
                  <div className="mt-2.5 text-[11px] text-muted-foreground">
                    {ts.total} practice {ts.total === 1 ? "set" : "sets"} available —
                    start practicing to see your progress.
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Dumbbell className="h-3 w-3" />
                      Practice
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] tabular-nums">
                      <StatRow label="Sets" value={`${ts.attempted}/${ts.total}`} />
                      <StatRow label="Avg" value={ts.avg > 0 ? `${ts.avg}%` : "—"} />
                      <StatRow label="Best" value={ts.best > 0 ? `${ts.best}%` : "—"} />
                      <StatRow label="Last" value={ts.last > 0 ? `${ts.last}%` : "—"} />
                    </div>
                  </div>
                )}

                <div className="mt-2.5 border-t border-border/60 pt-2">
                  <Link
                    to="/academic/dashboard/$subjectId/study/$topicId"
                    params={{ subjectId, topicId: t.id }}
                    search={{ view: "learn" as const }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[10px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <BookOpen className="h-3 w-3" />
                    Study this topic
                  </Link>
                </div>
              </HoverCardContent>
            </HoverCard>
          );
        })}
        {total === 0 && (
          <span className="col-span-full text-[11px] text-muted-foreground">
            No topics
          </span>
        )}
      </div>

      {paginated && (
        <div className="flex items-center justify-between border-t border-border/60 pt-2">
          <span className="text-[10px] tabular-nums text-muted-foreground">
            Page {page + 1} / {pageCount}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="grid h-6 w-6 place-items-center rounded-md border border-border/60 text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={page >= pageCount - 1}
              className="grid h-6 w-6 place-items-center rounded-md border border-border/60 text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
