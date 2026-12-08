import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveContainer, LineChart, Line } from "recharts";
import { Delta } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

function bandAccent(score: number) {
  if (score >= 75) return { fg: "text-accent-green", bg: "var(--color-accent-green)" };
  if (score >= 60) return { fg: "text-accent-indigo", bg: "var(--color-accent-indigo)" };
  if (score >= 40) return { fg: "text-accent-yellow", bg: "var(--color-accent-yellow)" };
  return { fg: "text-accent-coral", bg: "var(--color-accent-coral)" };
}

export interface PerfRow {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
  delta?: number | null;
}

const GRADE_BANDS = [
  { letter: "A", token: "var(--color-accent-green)" },
  { letter: "B", token: "var(--color-accent-indigo)" },
  { letter: "C", token: "var(--color-accent-yellow)" },
  { letter: "D", token: "var(--color-accent-rose)" },
  { letter: "E", token: "var(--color-accent-coral)" },
] as const;

export function PerformanceCard({
  value,
  delta,
  trend,
  mode,
  rows,
  gradeMix,
  chips,
}: {
  value: number;
  delta: number | null;
  trend: Array<{ v: number }>;
  mode: "all" | "single";
  rows: PerfRow[];
  gradeMix?: number[];
  chips: Array<{ label: string; value: string | number }>;
}) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const totalMix = gradeMix?.reduce((s, n) => s + n, 0) ?? 0;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Performance</div>
            <div className="mt-2 text-4xl font-semibold tabular-nums">{value}%</div>
            <div className="mt-1"><Delta value={delta} /></div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-green-soft text-accent-green">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="uppercase tracking-wide text-muted-foreground">
              {mode === "all" ? "By subject" : "By section"}
            </span>
            {sorted.length > 1 && (
              <div className="flex gap-1">
                {top && top.value >= 60 && (
                  <Badge variant="secondary" className="bg-accent-green-soft text-accent-green hover:bg-accent-green-soft">
                    Best · {top.label}
                  </Badge>
                )}
                {bottom && bottom.value < 60 && bottom.key !== top?.key && (
                  <Badge variant="secondary" className="bg-accent-coral-soft text-accent-coral hover:bg-accent-coral-soft">
                    Needs attention · {bottom.label}
                  </Badge>
                )}
              </div>
            )}
          </div>
          {sorted.length === 0 ? (
            <p className="text-sm text-muted-foreground">No graded data yet.</p>
          ) : (
            <ul className="space-y-2">
              {sorted.slice(0, 5).map((r) => {
                const acc = bandAccent(r.value);
                return (
                  <li key={r.key} className="flex items-center gap-3">
                    <div className="w-20 shrink-0 truncate text-xs font-medium">{r.label}</div>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(2, r.value)}%`, background: acc.bg }}
                      />
                    </div>
                    <div className={cn("w-10 shrink-0 text-right text-xs font-semibold tabular-nums", acc.fg)}>
                      {r.value}%
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {mode === "single" && gradeMix && totalMix > 0 && (
            <div className="mt-3">
              <div className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Grade mix</div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                {GRADE_BANDS.map((b, i) => {
                  const pct = (gradeMix[i] / totalMix) * 100;
                  if (!pct) return null;
                  return <div key={b.letter} style={{ width: `${pct}%`, background: b.token }} />;
                })}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
                {GRADE_BANDS.map((b, i) => (
                  <span key={b.letter} style={{ color: gradeMix[i] ? b.token : undefined }}>
                    {b.letter} {gradeMix[i]}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {trend && trend.length > 0 && (
          <div className="mt-4 h-10">
            <ResponsiveContainer>
              <LineChart data={trend}>
                <Line type="monotone" dataKey="v" stroke="var(--color-accent-green)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {chips && chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <div key={c.label} className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs">
                <span className="text-muted-foreground">{c.label}: </span>
                <span className="font-semibold tabular-nums">{c.value}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
