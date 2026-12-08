import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { ScoreGauge } from "./score-gauge";
import { currentUser } from "@/lib/user";
import type { CommMetric } from "../mock-data";

type Props = {
  metrics: CommMetric[];
  fillerWords: string[];
  speechRate: { averageWpm: number; narrative: string; series: { date: string; value: number }[] };
  showHello?: boolean;
};

export function CommunicationPanel({ metrics, fillerWords, speechRate, showHello = true }: Props) {
  return (
    <div className="space-y-6">
      {showHello && (
        <h2 className="text-2xl font-semibold text-foreground">
          Hello <span className="text-primary">{currentUser.name}</span>
        </h2>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {metrics.map((m) => (
          <MetricCard key={m.key} metric={m} />
        ))}

        {/* Filler words */}
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-base font-semibold text-foreground">Filler words</div>
          <p className="mt-1 text-xs text-muted-foreground">
            These are words like "um," "like," or "you know" that you say when you're thinking.
            Everyone uses them—it's totally normal.
          </p>
          <div className="mt-4 rounded-lg border border-border p-4">
            <div className="text-xs font-medium text-foreground">Most used words</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {fillerWords.map((w) => (
                <span key={w} className="rounded-md bg-primary/10 px-2.5 py-1 text-xs text-primary">
                  {w}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Speech rate */}
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-base font-semibold text-foreground">Speech Rate</div>
          <p className="mt-1 text-xs text-muted-foreground">
            This is your speaking speed — how many words you say in a minute.
          </p>
          <div className="mt-4 space-y-3 rounded-lg border border-border p-4">
            <div className="text-sm font-medium text-foreground">
              Average Pacing Score: {speechRate.averageWpm} WPM
            </div>
            <p className="text-xs text-muted-foreground">{speechRate.narrative}</p>
          </div>
          <div className="mt-4 rounded-lg border border-border p-4">
            <div className="mb-2 text-xs font-medium text-foreground">Speech rate across tests</div>
            <Trend
              data={speechRate.series}
              color="var(--primary)"
              yMax={Math.max(200, ...speechRate.series.map((s) => s.value))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: CommMetric }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-base font-semibold text-foreground">{metric.label}</div>
      <p className="mt-1 text-xs text-muted-foreground">{metric.description}</p>

      <div className="mt-4 rounded-lg border border-border p-4">
        <div className="text-xs font-medium text-foreground">Average {metric.label} Score</div>
        <div className="mt-3 flex flex-col items-center">
          <ScoreGauge value={metric.score} label={metric.band} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{metric.narrative}</p>
      </div>

      <div className="mt-4 rounded-lg border border-border p-4">
        <div className="mb-2 text-xs font-medium text-foreground">
          {metric.label} score across tests
        </div>
        <Trend data={metric.series} color="var(--primary)" />
      </div>
    </div>
  );
}

function Trend({
  data,
  color,
  yMax = 100,
}: {
  data: { date: string; value: number }[];
  color: string;
  yMax?: number;
}) {
  return (
    <div className="h-[180px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, yMax]}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={28}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={data.length < 5}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
