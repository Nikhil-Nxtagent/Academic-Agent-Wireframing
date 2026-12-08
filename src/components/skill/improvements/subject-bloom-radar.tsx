import {
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { SUBJECTS } from "../mock-data";
import { getSubjectBloomRadar } from "./mock-data";

const BLOOM_DESCRIPTIONS: Record<string, string> = {
  Remember: "Recall facts, syntax, and definitions from memory.",
  Understand: "Explain concepts and interpret what code is doing.",
  Apply: "Use what you know to write code that solves a given problem.",
  Analyze: "Break down code, trace execution, and find bugs.",
  Evaluate: "Judge trade-offs and pick the better approach with reasoning.",
};

export function SubjectBloomRadar({ subjectId }: { subjectId: string }) {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  const data = getSubjectBloomRadar(subjectId);
  const hasData = data.some((d) => d.value > 0);

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-sm font-medium text-foreground">
        Skill Level Breakdown (Bloom's Taxonomy)
      </div>
      <div className="text-xs text-muted-foreground">
        Your performance across Bloom's levels{subject ? ` for ${subject.name}` : ""}
      </div>

      {hasData ? (
        <div className="mt-4 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="h-[360px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  data={data}
                  outerRadius="70%"
                  margin={{ top: 24, right: 60, bottom: 24, left: 60 }}
                >
                  <PolarGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fontSize: 11, fill: "var(--foreground)" }}
                  />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar
                    name="Target"
                    dataKey="target"
                    stroke="var(--chart-2)"
                    strokeDasharray="4 4"
                    fill="var(--chart-2)"
                    fillOpacity={0.05}
                    strokeWidth={2}
                  />
                  <Radar
                    name="Current"
                    dataKey="value"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: "var(--primary)" }}
                />
                Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg width="20" height="6" aria-hidden>
                  <line
                    x1="0"
                    y1="3"
                    x2="20"
                    y2="3"
                    stroke="var(--chart-2)"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                </svg>
                Target
              </span>
            </div>
          </div>

          <div className="space-y-2.5 lg:col-span-2">
            {data.map((d) => (
              <div
                key={d.axis}
                className="rounded-lg border border-border/60 bg-background/40 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{d.axis}</span>
                  <span className="text-sm tabular-nums text-foreground">
                    <span className="font-semibold">{d.value}%</span>
                    <span className="text-muted-foreground"> · target {d.target}%</span>
                  </span>
                </div>
                <div className="relative mt-2 h-1.5 w-full overflow-visible rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${d.value}%` }}
                  />
                  <div
                    className="absolute -top-0.5 h-2.5"
                    style={{
                      left: `${d.target}%`,
                      borderLeft: "2px dashed var(--chart-2)",
                    }}
                    aria-hidden
                  />
                </div>
                <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                  {BLOOM_DESCRIPTIONS[d.axis]}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-md bg-muted/40 p-6 text-center text-xs text-muted-foreground">
          Complete an assessment to see your Bloom's Taxonomy breakdown.
        </div>
      )}
    </div>
  );
}
