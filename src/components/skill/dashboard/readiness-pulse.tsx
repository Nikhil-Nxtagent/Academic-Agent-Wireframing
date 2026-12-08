import { Link } from "@tanstack/react-router";
import { TrendingUp, TrendingDown, Activity, CalendarClock, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PRACTICE_PERFORMANCE,
  ASSESSMENT_PERFORMANCE,
  ASSESSMENTS,
  PRACTICE_COMM,
} from "../mock-data";

function combinedReadiness() {
  const practice = PRACTICE_PERFORMANCE.overallScorePct;
  const assess = ASSESSMENT_PERFORMANCE.overallScorePct;
  const comm = Math.round(
    PRACTICE_COMM.reduce((a, m) => a + m.score, 0) / Math.max(1, PRACTICE_COMM.length),
  );
  return Math.round(practice * 0.5 + assess * 0.3 + comm * 0.2);
}

export function ReadinessPulse() {
  const overall = combinedReadiness();
  const delta = 3; // mock weekly delta
  const upcoming = ASSESSMENTS.filter((a) => a.status === "upcoming" || a.status === "ongoing");
  const soonest = upcoming[0];
  const comm = Math.round(
    PRACTICE_COMM.reduce((a, m) => a + m.score, 0) / Math.max(1, PRACTICE_COMM.length),
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Tile
        label="Overall Readiness"
        value={`${overall}%`}
        hint={
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-xs font-medium",
              delta >= 0 ? "text-emerald-600" : "text-destructive",
            )}
          >
            {delta >= 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            {delta >= 0 ? "+" : ""}
            {delta} vs last week
          </span>
        }
        accent="from-primary/15 to-primary/0"
      />
      <Tile
        label="This week"
        value={`${PRACTICE_PERFORMANCE.totalTestsCompleted}`}
        hint={
          <span className="text-xs text-muted-foreground">
            practices · {ASSESSMENT_PERFORMANCE.completed} assessments
          </span>
        }
        icon={<Activity className="h-4 w-4 text-primary" />}
      />
      <Tile
        label="Open deadlines"
        value={`${upcoming.length || ASSESSMENT_PERFORMANCE.upcoming}`}
        hint={
          <span className="truncate text-xs text-muted-foreground">
            {soonest ? `Next: ${soonest.subject} R${soonest.round}` : "No upcoming"}
          </span>
        }
        icon={<CalendarClock className="h-4 w-4 text-primary" />}
        href="/readiness/calendar"
      />
      <Tile
        label="Communication"
        value={`${comm}%`}
        hint={<span className="text-xs text-muted-foreground">avg of 4 metrics</span>}
        icon={<MessageSquare className="h-4 w-4 text-primary" />}
        href="/skill/practice/communication"
      />
    </div>
  );
}

function Tile({
  label,
  value,
  hint,
  icon,
  accent,
  href,
}: {
  label: string;
  value: string;
  hint: React.ReactNode;
  icon?: React.ReactNode;
  accent?: string;
  href?: string;
}) {
  const inner = (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card p-4 transition-colors",
        href && "hover:border-primary/50",
      )}
    >
      {accent && (
        <div
          className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br", accent)}
          aria-hidden
        />
      )}
      <div className="relative flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
        {icon}
      </div>
      <div className="relative mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</div>
      <div className="relative mt-1">{hint}</div>
    </div>
  );
  return href ? (
    <Link to={href} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
