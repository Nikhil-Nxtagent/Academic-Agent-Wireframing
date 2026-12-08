import {
  ArrowDown,
  ArrowUp,
  Minus,
  Sparkles,
  TrendingUp,
  Calendar,
  Trophy,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  BASELINES,
  formatDateShort,
  getDelta,
  getOrderedBaselines,
  type Baseline,
} from "./baseline-data";

type SeriesKey = "overall" | "technical" | "professional" | "personality";

const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: "overall", label: "Overall", color: "var(--chart-1)" },
  { key: "technical", label: "Technical", color: "var(--chart-2)" },
  { key: "professional", label: "Professional", color: "var(--chart-3)" },
  { key: "personality", label: "Personality", color: "var(--chart-4)" },
];

export function BaselineProgress() {
  const ordered = getOrderedBaselines();
  const completed = ordered.filter((b) => b.status === "completed");
  const latest = ordered[ordered.length - 1];
  const previous = ordered[ordered.length - 2];

  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    overall: true,
    technical: true,
    professional: true,
    personality: false,
  });

  if (ordered.length < 2) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <TrendingUp className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-base font-semibold text-foreground">
          Take your second baseline to see progress
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Once you complete another baseline, you'll see how your scores have
          changed over time.
        </p>
      </Card>
    );
  }

  const overallDelta = getDelta(latest.scores.overall, previous?.scores.overall);

  const chartData = ordered.map((b) => ({
    name: `B${b.number}`,
    date: formatDateShort(b.startDate),
    overall: b.scores.overall,
    technical: b.scores.technical,
    professional: b.scores.professional,
    personality: b.scores.personality,
  }));

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard
          icon={<Trophy className="h-4 w-4" />}
          label="Baselines completed"
          value={String(completed.length)}
          hint={
            latest.status === "in_progress"
              ? `${latest.label} in progress`
              : "All caught up"
          }
        />
        <KpiCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Latest overall score"
          value={`${latest.scores.overall}`}
          delta={overallDelta}
          hint={previous ? `vs ${previous.label}` : undefined}
        />
        <KpiCard
          icon={<Calendar className="h-4 w-4" />}
          label="Time on plan"
          value={getTimeOnPlan(ordered[0].startDate, latest.startDate)}
          hint={`Since ${formatDateShort(ordered[0].startDate)}`}
        />
      </div>

      {/* Trend chart */}
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Score trend
            </h3>
            <p className="text-sm text-muted-foreground">
              How your readiness has moved across baselines.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SERIES.map((s) => {
              const active = visible[s.key];
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() =>
                    setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-border bg-muted text-foreground"
                      : "border-border bg-transparent text-muted-foreground hover:bg-muted/50",
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke="var(--muted-foreground)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 100]}
                stroke="var(--muted-foreground)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.5rem",
                  color: "var(--popover-foreground)",
                  fontSize: "0.8rem",
                }}
                labelFormatter={(_, payload) => {
                  const d = payload?.[0]?.payload as
                    | { date: string }
                    | undefined;
                  return d?.date ?? "";
                }}
              />
              {SERIES.filter((s) => visible[s.key]).map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={{ r: 4, strokeWidth: 0, fill: s.color }}
                  activeDot={{ r: 6 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Comparison table */}
      <Card className="p-6">
        <h3 className="text-base font-semibold text-foreground">
          Baseline-by-baseline comparison
        </h3>
        <p className="text-sm text-muted-foreground">
          Score deltas are vs. the previous baseline.
        </p>
        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Baseline</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Overall Readiness</TableHead>
                <TableHead className="text-right">Technical</TableHead>
                <TableHead className="text-right">HR</TableHead>
                <TableHead className="text-right">Personality</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered
                .slice()
                .reverse()
                .map((b, idxFromEnd) => {
                  const idx = ordered.length - 1 - idxFromEnd;
                  const prev = idx > 0 ? ordered[idx - 1] : undefined;
                  const isCurrent = b.status !== "completed";
                  return (
                    <TableRow
                      key={b.id}
                      className={cn(isCurrent && "bg-muted/40")}
                    >
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          {b.label}
                          {isCurrent && (
                            <Badge variant="secondary" className="text-[10px]">
                              Current
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateShort(b.startDate)}
                      </TableCell>
                      <ScoreCell value={b.scores.overall} prev={prev?.scores.overall} />
                      <ScoreCell value={b.scores.technical} prev={prev?.scores.technical} />
                      <ScoreCell value={b.scores.professional} prev={prev?.scores.professional} />
                      <ScoreCell value={b.scores.personality} prev={prev?.scores.personality} />
                      <TableCell>
                        <StatusBadge status={b.status} />
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Insights */}
      <Card className="p-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Insights</h3>
        </div>
        <ul className="mt-4 space-y-2.5">
          {deriveInsights(ordered).map((insight, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-sm text-muted-foreground"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="text-foreground">{insight}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  delta,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  delta?: number | null;
  hint?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-bold tabular-nums text-foreground">
          {value}
        </span>
        {delta != null && delta !== 0 && (
          <DeltaPill delta={delta} />
        )}
      </div>
      {hint && (
        <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
      )}
    </Card>
  );
}

function ScoreCell({ value, prev }: { value: number; prev?: number }) {
  const delta = getDelta(value, prev);
  return (
    <TableCell className="text-right">
      <div className="inline-flex items-center justify-end gap-1.5">
        <span className="font-medium tabular-nums text-foreground">{value}</span>
        {delta == null ? (
          <span className="text-xs text-muted-foreground">—</span>
        ) : (
          <DeltaPill delta={delta} compact />
        )}
      </div>
    </TableCell>
  );
}

function DeltaPill({
  delta,
  compact = false,
}: {
  delta: number;
  compact?: boolean;
}) {
  if (delta === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
        <Minus className="h-3 w-3" />
        {!compact && "0"}
      </span>
    );
  }
  const positive = delta > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        positive
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-destructive",
      )}
    >
      {positive ? (
        <ArrowUp className="h-3 w-3" />
      ) : (
        <ArrowDown className="h-3 w-3" />
      )}
      {positive ? "+" : ""}
      {delta}
    </span>
  );
}

function StatusBadge({ status }: { status: Baseline["status"] }) {
  if (status === "completed") {
    return (
      <Badge
        variant="secondary"
        className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
      >
        Completed
      </Badge>
    );
  }
  if (status === "in_progress") {
    return <Badge variant="secondary">In progress</Badge>;
  }
  return <Badge variant="outline">Upcoming</Badge>;
}

function getTimeOnPlan(firstISO: string, latestISO: string): string {
  const a = new Date(firstISO);
  const b = new Date(latestISO);
  const months =
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (months < 1) return "< 1 mo";
  if (months < 12) return `${months} mo`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  return rem ? `${years}y ${rem}mo` : `${years}y`;
}

function deriveInsights(ordered: Baseline[]): string[] {
  if (ordered.length < 2) return [];
  const first = ordered[0];
  const latest = ordered[ordered.length - 1];
  const out: string[] = [];

  const techDelta = latest.scores.technical - first.scores.technical;
  if (techDelta !== 0) {
    out.push(
      `Your Technical score has ${techDelta > 0 ? "improved" : "dropped"} by ${Math.abs(techDelta)} points across ${ordered.length} baselines.`,
    );
  }

  const dims = (
    [
      ["Technical", "technical"],
      ["Professional", "professional"],
      ["Personality", "personality"],
    ] as const
  ).map(([label, key]) => ({
    label,
    delta: latest.scores[key] - first.scores[key],
  }));
  const fastest = dims.reduce((a, b) => (b.delta > a.delta ? b : a));
  if (fastest.delta > 0) {
    out.push(`${fastest.label} readiness is your fastest-growing area.`);
  }

  const stale = ordered.find(
    (b) =>
      b.assessments.find((a) => a.id === "personality")?.completedAt ===
      first.assessments.find((a) => a.id === "personality")?.completedAt,
  );
  if (stale && ordered.length > 1) {
    const lastTaken = ordered
      .slice()
      .reverse()
      .find((b) =>
        b.assessments.some((a) => a.id === "personality" && a.completedAt),
      );
    if (lastTaken && lastTaken.number < latest.number) {
      out.push(
        `You haven't retaken the Personality assessment since ${lastTaken.label}.`,
      );
    }
  }

  return out.length ? out : ["Keep going — your next baseline will unlock more insights."];
}

// Suppress unused warning while exposing constants for future use.
void BASELINES;
