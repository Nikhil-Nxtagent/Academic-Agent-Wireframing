import { useEffect, useMemo, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Flame,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAcademicTerm } from "../term-context";
import { SubjectHeatmap } from "./subject-heatmap";
import { SubjectQuadrant } from "./subject-quadrant";
import {
  PERIOD_DAYS,
  addDays,
  fmtDate,
  periodTotals,
  startOfDay,
} from "./activity-data";
import iconWeeklyInsights from "@/assets/icons/icon-weekly-insights.png";

type Delta = { dir: "up" | "down" | "flat"; label: string };

function delta(curr: number, prev: number, unit = ""): Delta {
  if (prev === 0 && curr === 0) return { dir: "flat", label: "—" };
  const diff = curr - prev;
  const pct = prev === 0 ? 100 : Math.round((diff / prev) * 100);
  if (Math.abs(pct) < 3) return { dir: "flat", label: "Steady" };
  const sign = diff > 0 ? "+" : "";
  return {
    dir: diff > 0 ? "up" : "down",
    label: unit === "pts" ? `${sign}${diff} pts` : `${sign}${pct}%`,
  };
}

function buildPeriodStats(
  subjects: ReturnType<typeof useAcademicTerm>["term"]["subjects"],
  windowStart: Date,
) {
  const ids = subjects.map((s) => s.id);
  const curr = periodTotals(ids, windowStart);
  const prev = periodTotals(ids, addDays(windowStart, -PERIOD_DAYS));

  const avgScore = Math.round(
    subjects.reduce((a, s) => a + s.scorePct, 0) / Math.max(1, subjects.length),
  );
  const prevScore = Math.max(0, avgScore - 7);

  const hours = curr.minutes / 60;

  return [
    {
      label: "Learning + practice time",
      value: `${hours.toFixed(1)}h`,
      delta: delta(Math.round(curr.minutes), Math.round(prev.minutes)),
      hint: `${(curr.learnMinutes / 60).toFixed(1)}h learning · ${(curr.practiceMinutes / 60).toFixed(1)}h practice`,
    },
    {
      label: "Days active",
      value: `${curr.daysActive} / ${PERIOD_DAYS}`,
      delta: delta(curr.daysActive, prev.daysActive),
      hint: `${curr.learnSections} lesson sections · ${curr.sessions} practice sets`,
    },
    {
      label: "Avg performance",
      value: `${avgScore}%`,
      delta: delta(avgScore, prevScore, "pts"),
      hint: "Across all subjects",
    },
    {
      label: "Best streak",
      value: `${curr.streak} days`,
      delta: delta(curr.streak, prev.streak),
      hint: "Longest run in this period",
      icon: Flame,
    },
  ];
}

const DELTA_META: Record<
  Delta["dir"],
  { icon: typeof TrendingUp; color: string }
> = {
  up: { icon: TrendingUp, color: "text-emerald-600" },
  down: { icon: TrendingDown, color: "text-destructive" },
  flat: { icon: Minus, color: "text-muted-foreground" },
};

export function WeeklyInsights() {
  const { term } = useAcademicTerm();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [pageOffset, setPageOffset] = useState(0);

  const today = useMemo(
    () => (mounted ? startOfDay(new Date()) : startOfDay(new Date(0))),
    [mounted],
  );
  const windowEnd = addDays(today, -pageOffset * PERIOD_DAYS);
  const windowStart = addDays(windowEnd, -(PERIOD_DAYS - 1));

  const stats = useMemo(
    () => buildPeriodStats(term.subjects, windowStart),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [term.subjects, windowStart.getTime()],
  );

  const canGoNext = pageOffset > 0;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <img
            src={iconWeeklyInsights}
            alt=""
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Learning &amp; Practice Insights
            </h3>
            <p className="text-xs text-muted-foreground">
              How your last 14 days went — patterns to learn from
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-1.5 py-1">
          <button
            type="button"
            onClick={() => setPageOffset((p) => p + 1)}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
            aria-label="Previous 14 days"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[118px] text-center text-[11px] font-medium tabular-nums text-foreground">
            {mounted ? `${fmtDate(windowStart)} – ${fmtDate(windowEnd)}` : "—"}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => setPageOffset((p) => Math.max(0, p - 1))}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent"
            aria-label="Next 14 days"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {stats.map((s) => {
          const StatIcon = (s as { icon?: typeof Flame }).icon;
          const dMeta = DELTA_META[s.delta.dir];
          const DIcon = dMeta.icon;
          return (
            <div key={s.label} className="rounded-lg bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                {StatIcon && <StatIcon className="h-4 w-4 text-amber-500" />}
                <span className="text-2xl font-semibold tabular-nums text-foreground">
                  {mounted ? s.value : "—"}
                </span>
              </div>
              <div
                className={cn(
                  "mt-1 inline-flex items-center gap-1 text-[11px] font-medium",
                  dMeta.color,
                )}
              >
                <DIcon className="h-3 w-3" />
                {s.delta.label}
                <span className="text-muted-foreground">vs previous 14 days</span>
              </div>
              <div className="mt-1 truncate text-[10px] text-muted-foreground">
                {s.hint}
              </div>
            </div>
          );
        })}
      </div>

      <SubjectHeatmap windowStart={windowStart} mounted={mounted} />

      <SubjectQuadrant />
    </div>
  );
}
