import { Layers, Target } from "lucide-react";
import { cn } from "@/lib/utils";

export type PerformanceRow = { label: string; hit: number; total: number };

export function weakestPerformance(rows: PerformanceRow[]): PerformanceRow | null {
  const incomplete = rows.filter((row) => row.total > 0 && row.hit < row.total);
  if (!incomplete.length) return null;
  return incomplete.reduce((a, b) => (a.hit / a.total <= b.hit / b.total ? a : b));
}

function scoreTone(pct: number) {
  return pct >= 70
    ? { text: "text-emerald-600", fill: "bg-emerald-500", soft: "bg-emerald-500/15" }
    : pct >= 45
      ? { text: "text-amber-600", fill: "bg-amber-500", soft: "bg-amber-500/15" }
      : { text: "text-destructive", fill: "bg-destructive", soft: "bg-destructive/10" };
}

const percentage = (row: PerformanceRow) =>
  row.total ? Math.round((row.hit / row.total) * 100) : 0;

const displayMarks = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

function statusLabel(pct: number) {
  return pct >= 70 ? "High performance" : pct >= 45 ? "Room for growth" : "Critical review";
}

export function TopicPerformanceDonut({
  rows,
  accuracy,
  marksLabel = false,
}: {
  rows: PerformanceRow[];
  accuracy: number;
  marksLabel?: boolean;
}) {
  const attempted = rows.filter((row) => row.hit > 0).length;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex gap-3">
            <div className="mt-0.5 rounded-xl bg-primary/10 p-2 text-primary">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">By topic</h2>
              <p className="text-[11px] text-muted-foreground">Where your marks came from in this set</p>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Total score</span>
            <span className="text-3xl font-extrabold tabular-nums text-foreground">{accuracy}<span className="text-base font-bold text-muted-foreground">%</span></span>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          {rows.map((row) => {
            const pct = percentage(row);
            const tone = scoreTone(pct);
            return (
              <div key={row.label}>
                <div className="mb-1.5 flex items-end justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <span className={cn("block text-[10px] font-bold uppercase tracking-wider", tone.text)}>
                      {statusLabel(pct)}
                    </span>
                    <h3 className="truncate text-sm font-semibold text-foreground">{row.label}</h3>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-medium tabular-nums text-muted-foreground">
                      {displayMarks(row.hit)}/{displayMarks(row.total)}{marksLabel ? " marks" : ""}
                    </span>
                    <span className={cn("text-base font-bold tabular-nums", tone.text)}>{pct}%</span>
                  </div>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full transition-all duration-700 ease-out", tone.fill)}
                    style={{ width: `${pct}%` }}
                    role="img"
                    aria-label={`${row.label}: ${pct}%`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-around border-t border-border bg-muted/40 px-5 py-3 text-center">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Weighted average</p>
          <p className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">{accuracy}% overall</p>
        </div>
        <div className="w-px bg-border" />
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Topic coverage</p>
          <p className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">{attempted} of {rows.length} attempted</p>
        </div>
      </div>
    </section>
  );
}

export function BloomPerformanceSteps({
  rows,
  weakestLabel,
  marksLabel = false,
}: {
  rows: PerformanceRow[];
  weakestLabel?: string;
  marksLabel?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-primary" />
        <div>
          <h2 className="text-sm font-semibold text-foreground">Bloom&apos;s levels</h2>
          <p className="text-[11px] text-muted-foreground">Remember through Create — thinking depth</p>
        </div>
      </div>
      <div className="mt-6 flex min-h-40 items-end gap-2">
        {rows.map((row, index) => {
          const pct = percentage(row);
          const isWeakest = weakestLabel === row.label && row.hit < row.total;
          const height = 36 + (pct / 100) * 86;
          return (
            <div key={row.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              {isWeakest && <span className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[9px] font-semibold text-destructive">Focus</span>}
              <span className={cn("text-[11px] font-semibold tabular-nums", scoreTone(pct).text)}>{pct}%</span>
              <div
                title={`${row.label}: ${displayMarks(row.hit)}/${displayMarks(row.total)}${marksLabel ? " marks" : ""} (${pct}%)`}
                className={cn("flex w-full flex-col items-center justify-end rounded-t-lg pb-1.5 transition-all", scoreTone(pct).soft, index === rows.length - 1 && "rounded-br-lg", index === 0 && "rounded-bl-lg", isWeakest && "ring-2 ring-destructive/40")}
                style={{ height: `${height}px` }}
              >
                <span className="text-[10px] tabular-nums text-muted-foreground">{displayMarks(row.hit)}/{displayMarks(row.total)}</span>
              </div>
              <span className="w-full truncate text-center text-[10px] font-medium capitalize text-muted-foreground">{row.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}