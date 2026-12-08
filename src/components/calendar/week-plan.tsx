import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AGENTS, addDays, getEventsForDate, startOfWeek } from "./mock-data";

const DAY_LABELS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function fmtRange(start: Date, end: Date) {
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();
  const m = (d: Date) => d.toLocaleDateString(undefined, { month: "short" });
  if (sameMonth && sameYear) {
    return `${m(start)} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
  }
  if (sameYear) {
    return `${m(start)} ${start.getDate()} – ${m(end)} ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${m(start)} ${start.getDate()}, ${start.getFullYear()} – ${m(end)} ${end.getDate()}, ${end.getFullYear()}`;
}

export function WeekPlan() {
  const todayWeekStart = startOfWeek(new Date());
  const [weekStart, setWeekStart] = useState<Date>(todayWeekStart);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = days[6];

  const diffWeeks = Math.round(
    (weekStart.getTime() - todayWeekStart.getTime()) / (7 * 24 * 60 * 60 * 1000),
  );
  const subtitle =
    diffWeeks === 0
      ? "This week"
      : diffWeeks === -1
        ? "Last week"
        : diffWeeks === 1
          ? "Next week"
          : diffWeeks < 0
            ? `${Math.abs(diffWeeks)} weeks ago`
            : `In ${diffWeeks} weeks`;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {subtitle}
          </div>
          <div
            className="mt-1 text-base font-semibold tracking-tight text-foreground"
            suppressHydrationWarning
          >
            {fmtRange(weekStart, weekEnd)}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {diffWeeks !== 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setWeekStart(todayWeekStart)}
            >
              Today
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
          {days.map((d, i) => {
            const events = getEventsForDate(d);
            const isToday = sameDay(d, today);
            return (
              <div
                key={i}
                className={cn(
                  "flex min-h-[170px] flex-col rounded-lg border p-3 transition-colors",
                  isToday
                    ? "border-transparent bg-[linear-gradient(135deg,color-mix(in_oklab,var(--accent-green)_92%,black)_0%,color-mix(in_oklab,var(--accent-green)_78%,black_18%)_100%)] shadow-[var(--shadow-card)]"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-[0.12em]",
                      isToday ? "text-white/80" : "text-muted-foreground",
                    )}
                  >
                    {DAY_LABELS[i]}
                  </span>
                  <span
                    className={cn(
                      "text-lg font-semibold tabular-nums",
                      isToday ? "text-white" : "text-foreground",
                    )}
                  >
                    {d.getDate()}
                  </span>
                </div>
                <div className={cn("mt-2 h-px w-full", isToday ? "bg-white/25" : "bg-border")} />
                <div className="mt-2 flex flex-1 flex-col gap-2.5">
                  {events.length === 0 ? (
                    <div
                      className={cn(
                        "flex flex-1 items-center justify-center text-sm",
                        isToday ? "text-white/60" : "text-muted-foreground/50",
                      )}
                    >
                      —
                    </div>
                  ) : (
                    events.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          /* future: navigate to agent */
                        }}
                        className={cn(
                          "group -mx-1.5 flex flex-col gap-0.5 rounded-md px-1.5 py-1 text-left transition-colors",
                          isToday ? "hover:bg-white/15" : "hover:bg-muted/60",
                        )}
                      >
                        <div
                          className={cn(
                            "flex items-center gap-1.5 text-[10px] font-medium tabular-nums",
                            isToday ? "text-white/80" : "text-muted-foreground",
                          )}
                        >
                          {e.isDeadline && (
                            <span
                              className={cn(
                                "h-1 w-1 rounded-full",
                                isToday ? "bg-white" : "bg-destructive",
                              )}
                            />
                          )}
                          <span>{e.time}</span>
                          {e.isDeadline && (
                            <span
                              className={cn(
                                "italic",
                                isToday ? "text-white" : "text-destructive/80",
                              )}
                            >
                              Due
                            </span>
                          )}
                        </div>
                        <div
                          className={cn(
                            "truncate text-[12.5px] font-medium leading-snug",
                            isToday ? "text-white" : "text-foreground",
                          )}
                        >
                          {e.title}
                        </div>
                        <div
                          className={cn(
                            "text-[9.5px] font-semibold uppercase tracking-[0.1em]",
                            isToday ? "text-white/70" : "text-muted-foreground/70",
                          )}
                        >
                          {AGENTS[e.agent].label}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
