import { useMemo } from "react";
import type { ComponentProps } from "react";
import { DayButton } from "react-day-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { TodaysTasks } from "./todays-tasks";
import {
  AGENTS,
  TASKS,
  WEEK_EVENTS,
  dateForOffset,
  type AgentKey,
} from "./mock-data";

type DeadlineEntry = {
  title: string;
  agent: AgentKey;
  time?: string;
};

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function TasksWithCalendar({
  selectedDate,
  onSelectDate,
}: {
  selectedDate: Date;
  onSelectDate: (d: Date) => void;
}) {
  const { deadlinesByDay, deadlineDates } = useMemo(() => {
    const map = new Map<string, DeadlineEntry[]>();
    const push = (date: Date, entry: DeadlineEntry) => {
      const key = ymd(date);
      const arr = map.get(key) ?? [];
      arr.push(entry);
      map.set(key, arr);
    };

    WEEK_EVENTS.filter((e) => e.isDeadline).forEach((e) =>
      push(e.date, { title: e.title, agent: e.agent, time: e.time }),
    );
    TASKS.filter((t) => t.priority === "high").forEach((t) =>
      push(dateForOffset(t.dayOffset), {
        title: t.title,
        agent: t.agent,
        time: t.time,
      }),
    );

    const dates: Date[] = [];
    map.forEach((_, key) => {
      const [y, m, d] = key.split("-").map(Number);
      dates.push(new Date(y, m - 1, d));
    });
    return { deadlinesByDay: map, deadlineDates: dates };
  }, []);

  const renderDayButton = (props: ComponentProps<typeof DayButton>) => {
    const key = ymd(props.day.date);
    const entries = deadlinesByDay.get(key);

    if (!entries || entries.length === 0) {
      return <CalendarDayButton {...props} />;
    }

    const dots = entries.slice(0, 3);

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <CalendarDayButton
            {...props}
            className="relative"
          >
            <span>{props.day.date.getDate()}</span>
            <span className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5">
              {dots.map((e, i) => (
                <span
                  key={i}
                  className={cn("h-1 w-1 rounded-full", AGENTS[e.agent].dot)}
                />
              ))}
            </span>
          </CalendarDayButton>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          className="max-w-xs bg-popover p-0 text-popover-foreground shadow-md"
        >
          <div className="border-b border-border px-3 py-2 text-xs font-semibold">
            {props.day.date.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </div>
          <ul className="flex flex-col gap-1.5 px-3 py-2">
            {entries.map((e, i) => {
              const agent = AGENTS[e.agent];
              return (
                <li key={i} className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                      agent.dot,
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium leading-snug">
                      {e.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px]",
                          agent.chip,
                        )}
                      >
                        {agent.label}
                      </span>
                      {e.time && (
                        <span className="text-[10px] text-muted-foreground">
                          {e.time}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <TodaysTasks selectedDate={selectedDate} />
      </div>
      <div className="lg:col-span-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Pick a date</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Hover a dot to see deadline details
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Deadline
            </span>
          </CardHeader>
          <CardContent>
            <div className="relative isolate overflow-hidden rounded-2xl border border-white/40 bg-white/55 p-3 shadow-[0_8px_32px_-12px_oklch(0.2_0.04_280/_0.15)] dark:border-white/10 dark:bg-white/5">
              {/* Safari-safe backdrop blur layer */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-[inherit] backdrop-blur-xl backdrop-saturate-150"
              />
              <div className="relative">
                <TooltipProvider delayDuration={150}>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => d && onSelectDate(d)}
                    modifiers={{ deadline: deadlineDates }}
                    components={{ DayButton: renderDayButton }}
                    classNames={{
                      root: "w-full",
                      weekday:
                        "text-muted-foreground flex-1 select-none rounded-md text-[11px] font-medium uppercase tracking-wide",
                      month_caption:
                        "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size) text-sm font-semibold",
                      outside:
                        "text-muted-foreground/40 aria-selected:text-muted-foreground/60",
                      today:
                        "bg-accent/60 text-accent-foreground rounded-md ring-1 ring-border data-[selected=true]:rounded-md data-[selected=true]:ring-0",
                    }}
                    className={cn("pointer-events-auto w-full bg-transparent p-0 [--cell-size:2.5rem]")}
                  />
                </TooltipProvider>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
