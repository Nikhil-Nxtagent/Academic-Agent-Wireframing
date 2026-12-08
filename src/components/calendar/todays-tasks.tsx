import { useState, useSyncExternalStore } from "react";
import { ChevronRight, Sparkles, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  AGENTS,
  getTasksForDate,
  getMissedHighPriorityTasks,
  dateForOffset,
  subscribeTasks,
  TASKS,
  type Task,
} from "./mock-data";

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function TaskRow({
  task,
  isDone,
  onToggle,
  meta,
  overdue,
}: {
  task: Task;
  isDone: boolean;
  onToggle: (v: boolean) => void;
  meta: string;
  overdue?: boolean;
}) {
  const agent = AGENTS[task.agent];
  return (
    <button
      type="button"
      onClick={() => {
        /* future: navigate to agent */
      }}
      className="group flex items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent"
    >
      <Checkbox
        checked={isDone}
        onCheckedChange={(v) => onToggle(!!v)}
        onClick={(e) => e.stopPropagation()}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "text-sm font-medium text-foreground",
              isDone && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", agent.chip)}>
            {agent.label}
          </span>
          {task.priority === "high" && (
            <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
              High priority
            </Badge>
          )}
          {overdue && (
            <span className="text-[10px] font-medium uppercase tracking-wide text-destructive">
              Overdue
            </span>
          )}
          {task.autoAdded && (
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Sparkles className="h-3 w-3" /> auto-added
            </span>
          )}
        </div>
        <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

export function TodaysTasks({ selectedDate }: { selectedDate: Date }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const toggle = (id: string, v: boolean) => setDone((d) => ({ ...d, [id]: v }));

  // Re-render when actions are added to calendar from elsewhere (e.g. Readiness page).
  useSyncExternalStore(
    subscribeTasks,
    () => TASKS.length,
    () => TASKS.length,
  );

  const tasks = getTasksForDate(selectedDate);
  const today = new Date();
  const isToday = isSameDay(selectedDate, today);
  const dateLabel = selectedDate.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const todayTitle = isToday ? "Today's tasks" : `Tasks for ${dateLabel}`;
  const doneCount = tasks.filter((t) => done[t.id]).length;

  const completedIds = new Set(Object.entries(done).filter(([, v]) => v).map(([k]) => k));
  const missed = getMissedHighPriorityTasks(completedIds);

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  return (
    <Card>
      <Tabs defaultValue="today" className="flex flex-col">

        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle suppressHydrationWarning>{todayTitle}</CardTitle>
            <span className="text-xs text-muted-foreground">
              {doneCount}/{tasks.length} done
            </span>
          </div>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="missed" className="gap-2">
              Missed
              {missed.length > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground">
                  {missed.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </CardHeader>
        <CardContent className="flex-1">
          <TabsContent value="today" className="mt-0 flex flex-col gap-2">
            {tasks.length === 0 && (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No tasks scheduled for this day.
              </p>
            )}
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                isDone={!!done[task.id]}
                onToggle={(v) => toggle(task.id, v)}
                meta={`${task.time} · ${task.duration}`}
              />
            ))}
          </TabsContent>
          <TabsContent value="missed" className="mt-0 flex flex-col gap-2">
            {missed.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                Nothing missed — you're on track.
              </div>
            )}
            {missed.map((task) => {
              const d = dateForOffset(task.dayOffset);
              const daysAgo = Math.round(
                (todayMidnight.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
              );
              const dateStr = d.toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              });
              return (
                <TaskRow
                  key={task.id}
                  task={task}
                  isDone={!!done[task.id]}
                  onToggle={(v) => toggle(task.id, v)}
                  meta={`${dateStr} · ${daysAgo}d overdue · ${task.time}`}
                  overdue
                />
              );
            })}
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}
