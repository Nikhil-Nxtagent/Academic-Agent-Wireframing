import { Link } from "@tanstack/react-router";
import {
  CalendarRange,
  TrendingUp,
  TrendingDown,
  Minus,
  Star,
  Flame,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS, PRACTICE_COMM } from "../mock-data";
import { SubjectHeatmap } from "./subject-heatmap";
import { SubjectQuadrant } from "./subject-quadrant";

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

type TrendKind = "up" | "down" | "flat" | "focus";

type Insight = {
  id: string;
  kind: TrendKind;
  chip: string;
  text: string;
};

function buildWeekly() {
  // Stable mock weekly numbers derived from existing mocks.
  const allTopics = SUBJECTS.flatMap((s) =>
    s.chapters.flatMap((c) => c.topics.map((t) => ({ ...t, subject: s.name }))),
  );
  const attempted = allTopics.filter((t) => t.score > 0);
  const avgAccuracy = attempted.length
    ? Math.round(attempted.reduce((a, t) => a + t.score, 0) / attempted.length)
    : 0;
  const prevAccuracy = Math.max(0, avgAccuracy - 9);

  const hours = 4.5;
  const prevHours = 3.2;

  const daysActive = 5;
  const prevDays = 4;

  const streak = 5;

  const weakest = [...attempted].sort((a, b) => a.score - b.score)[0];
  const strongest = [...attempted].sort((a, b) => b.score - a.score)[0];
  const weakComm = [...PRACTICE_COMM].sort((a, b) => a.score - b.score)[0];

  const stats = [
    {
      label: "Practice hours",
      value: `${hours.toFixed(1)}h`,
      delta: delta(hours * 10, prevHours * 10),
    },
    {
      label: "Days active",
      value: `${daysActive} / 7`,
      delta: delta(daysActive, prevDays),
    },
    {
      label: "Avg accuracy",
      value: `${avgAccuracy}%`,
      delta: delta(avgAccuracy, prevAccuracy, "pts"),
    },
    {
      label: "Streak",
      value: `${streak} days`,
      delta: { dir: "flat", label: "Best in 3w" } as Delta,
      icon: Flame,
    },
  ];

  const insights: Insight[] = [];
  insights.push({
    id: "volume",
    kind: "up",
    chip: "Volume ↑",
    text: `You practiced ${hours.toFixed(1)} hours this week — ${Math.round(((hours - prevHours) / prevHours) * 100)}% more than last week.`,
  });
  insights.push({
    id: "consistency",
    kind: daysActive >= prevDays ? "up" : "down",
    chip: "Consistency",
    text: `Active ${daysActive} of 7 days with a ${streak}-day streak — your best run in 3 weeks.`,
  });
  if (strongest && weakest) {
    insights.push({
      id: "trend",
      kind: "up",
      chip: "Trend",
      text: `${strongest.name} (${strongest.subject}) is your strongest this week at ${strongest.score}%, while ${weakest.name} sits at ${weakest.score}%.`,
    });
  }
  if (weakComm && weakComm.score < 60) {
    insights.push({
      id: "watch",
      kind: "down",
      chip: "Watch",
      text: `${weakComm.label} dipped to ${weakComm.score}% (${weakComm.band} band) — short daily drills move this fastest.`,
    });
  }
  insights.push({
    id: "focus",
    kind: "focus",
    chip: "Focus next week",
    text: weakest
      ? `Spend two sessions on ${weakest.name} — biggest expected lift to your weekly average.`
      : `Pick one weak topic and commit two sessions to it next week.`,
  });

  return { stats, insights: insights.slice(0, 4) };
}

const TREND_META: Record<
  TrendKind,
  { icon: typeof TrendingUp; color: string; bg: string }
> = {
  up: { icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-500/10" },
  down: { icon: TrendingDown, color: "text-destructive", bg: "bg-destructive/10" },
  flat: { icon: Minus, color: "text-muted-foreground", bg: "bg-muted" },
  focus: { icon: Star, color: "text-primary", bg: "bg-primary/10" },
};

export function WeeklyInsights() {
  const { stats, insights } = buildWeekly();

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarRange className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Weekly Insights</h3>
            <p className="text-xs text-muted-foreground">
              How your last 7 days went — patterns to learn from
            </p>
          </div>
        </div>
        <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          This week
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {stats.map((s) => {
          const StatIcon = (s as { icon?: typeof Flame }).icon;
          const dMeta = TREND_META[s.delta.dir === "up" ? "up" : s.delta.dir === "down" ? "down" : "flat"];
          const DIcon = dMeta.icon;
          return (
            <div key={s.label} className="rounded-lg bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                {StatIcon && <StatIcon className="h-4 w-4 text-amber-500" />}
                <span className="text-2xl font-semibold tabular-nums text-foreground">
                  {s.value}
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
              </div>
            </div>
          );
        })}
      </div>

      <SubjectHeatmap />

      <SubjectQuadrant />

      <ul className="mt-4 space-y-2">
        {insights.map((it) => {
          const meta = TREND_META[it.kind];
          const Icon = meta.icon;
          return (
            <li
              key={it.id}
              className="flex items-start gap-3 rounded-lg border border-border p-3"
            >
              <span
                className={cn(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                  meta.bg,
                  meta.color,
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <span
                  className={cn(
                    "rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                    meta.color,
                  )}
                >
                  {it.chip}
                </span>
                <p className="mt-1 text-sm text-foreground">{it.text}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex justify-end">
        <Link
          to="/readiness/calendar"
          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          Plan my week
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
