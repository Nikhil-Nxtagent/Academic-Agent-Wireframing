import { Flame, CalendarRange } from "lucide-react";

const WEEK = [3, 1, 4, 2, 5, 0, 2, 3, 1, 4, 6, 2, 3, 4];

export function MomentumFooter() {
  const streak = 6;
  const max = Math.max(...WEEK, 1);
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
          <Flame className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-semibold text-foreground">{streak}-day streak</div>
          <div className="text-xs text-muted-foreground">Keep it going — practice today</div>
        </div>
      </div>

      <div className="flex items-end gap-1">
        {WEEK.map((v, i) => (
          <div
            key={i}
            className="w-2 rounded-sm bg-primary/70"
            style={{ height: `${8 + (v / max) * 28}px` }}
            aria-hidden
          />
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <CalendarRange className="h-4 w-4" />
        <span>Last 14 days</span>
      </div>
    </div>
  );
}
