import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  Tooltip,
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
} from "recharts";
import { CheckCircle2, Clock, CalendarDays, AlertTriangle, BookOpen } from "lucide-react";
import { currentUser } from "@/lib/user";
import { ASSESSMENT_PERFORMANCE, ASSESSMENTS } from "../mock-data";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function AssessmentsPerformance() {
  const p = ASSESSMENT_PERFORMANCE;
  const radarData = p.bars.map((b) => ({
    subject: b.subject,
    value: Math.max(b.round1, b.round2),
  }));

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">
        Hello <span className="text-primary">{currentUser.name}</span>
      </h2>

      <div className="rounded-xl border-l-4 border-destructive bg-card p-5 shadow-sm">
        <div className="text-sm text-muted-foreground">Overall Technical Score</div>
        <div className="mt-1 text-3xl font-bold text-destructive">{p.overallScorePct}%</div>
        <Progress value={p.overallScorePct} className="mt-3 h-2.5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile
          icon={<CheckCircle2 className="h-6 w-6 text-emerald-500" />}
          value={p.completed}
          label="Completed"
        />
        <KpiTile
          icon={<Clock className="h-6 w-6 text-amber-500" />}
          value={p.ongoing}
          label="Ongoing"
        />
        <KpiTile
          icon={<CalendarDays className="h-6 w-6 text-primary" />}
          value={p.upcoming}
          label="Upcoming"
        />
        <KpiTile
          icon={<AlertTriangle className="h-6 w-6 text-destructive" />}
          value={p.missed}
          label="Missed Assessments"
        />
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-base font-semibold text-foreground">Subject-wise Score Comparison</div>
        <div className="mt-3 h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={p.bars} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="subject"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                angle={-15}
                textAnchor="end"
                height={50}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="round1" name="Round-1" fill="var(--chart-3)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="round2" name="Round-2" fill="var(--chart-1)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-base font-semibold text-foreground">Cross-Subject Comparison</div>
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart
              data={radarData}
              outerRadius="70%"
              margin={{ top: 24, right: 80, bottom: 24, left: 80 }}
            >
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis
                dataKey="subject"
                tick={{ fontSize: 11, fill: "var(--foreground)" }}
              />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                dataKey="value"
                stroke="var(--primary)"
                fill="var(--primary)"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="text-base font-semibold text-foreground">Subject-wise Assessments</div>
          <span className="text-xs text-muted-foreground">All Subjects</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ASSESSMENTS.map((a) => {
            const statusLabel =
              a.status === "completed"
                ? "Completed"
                : a.status === "ongoing"
                  ? "Ongoing"
                  : a.status === "upcoming"
                    ? "Upcoming"
                    : "Missed";
            const statusColor =
              a.status === "completed"
                ? "text-emerald-600"
                : a.status === "ongoing"
                  ? "text-amber-600"
                  : a.status === "upcoming"
                    ? "text-primary"
                    : "text-destructive";
            return (
              <div key={a.id} className="rounded-lg border border-border p-3">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  Round {a.round}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{a.subject}</div>
                <div className={cn("mt-1 text-xs font-medium", statusColor)}>● {statusLabel}</div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Due: {a.deadline.split(",")[0]}</span>
                  {a.scorePct !== undefined && (
                    <span className="font-semibold tabular-nums text-foreground">
                      {a.scorePct}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KpiTile({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-5">
      {icon}
      <div className="text-3xl font-bold tabular-nums text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
