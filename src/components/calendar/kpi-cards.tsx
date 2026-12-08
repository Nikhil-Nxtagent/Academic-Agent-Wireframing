import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import iconStreak from "@/assets/kpi-streak.png";
import iconTime from "@/assets/kpi-time.png";
import iconTasks from "@/assets/kpi-tasks.png";
import iconDeadline from "@/assets/kpi-deadline.png";

type Kpi = {
  label: string;
  value: string;
  hint: string;
  icon: string;
  alt: string;
  progress?: number;
};

const KPIS: Kpi[] = [
  {
    label: "Active streak",
    value: "12 days",
    hint: "Keep it going — log a task today",
    icon: iconStreak,
    alt: "Flame icon",
  },
  {
    label: "Time this week",
    value: "4h 20m",
    hint: "of 7h planned",
    icon: iconTime,
    alt: "Clock icon",
    progress: 62,
  },
  {
    label: "Tasks due today",
    value: "4 tasks",
    hint: "1 high priority",
    icon: iconTasks,
    alt: "Checklist icon",
  },
  {
    label: "Next deadline",
    value: "in 2 days",
    hint: "Mock Interview submission",
    icon: iconDeadline,
    alt: "Calendar with clock icon",
  },
];

export function KpiCards() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {KPIS.map((k) => (
        <Card key={k.label}>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">{k.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                  {k.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{k.hint}</p>
              </div>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted/40">
                <img
                  src={k.icon}
                  alt={k.alt}
                  loading="lazy"
                  className="h-11 w-11 object-contain"
                />
              </div>
            </div>
            {typeof k.progress === "number" && (
              <Progress value={k.progress} className="mt-3 h-1.5" />
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
