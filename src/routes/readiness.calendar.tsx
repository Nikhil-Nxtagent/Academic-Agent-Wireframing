import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { KpiCards } from "@/components/calendar/kpi-cards";
import { WeekPlan } from "@/components/calendar/week-plan";
import { TasksWithCalendar } from "@/components/calendar/tasks-with-calendar";
import { AdherenceCard } from "@/components/calendar/adherence-card";
import { DeadlinesCard } from "@/components/calendar/deadlines-card";
import { currentUser } from "@/lib/user";

export const Route = createFileRoute("/readiness/calendar")({
  component: CalendarPage,
});

function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    );
  }, []);
  const firstName = currentUser.name.split(" ")[0];

  return (
    <div className="flex flex-col gap-6 p-6 lg:p-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome back, {firstName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground" suppressHydrationWarning>
          {today} · here's what to focus on next
        </p>
      </header>

      <KpiCards />

      <WeekPlan />

      <TasksWithCalendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DeadlinesCard />
        <AdherenceCard />
      </div>
    </div>
  );
}
