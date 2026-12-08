import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Delta } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, ChevronDown, ChevronRight, CheckCircle2, Clock, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { GradeBandBellCurve, type BellSeries } from "./GradeBandBellCurve";
import type { GradeBandInput } from "./GradeBandCards";
import type { PerfRow } from "./PerformanceCard";

function bandAccent(score: number) {
  if (score >= 75) return { fg: "text-accent-green", bg: "var(--color-accent-green)" };
  if (score >= 60) return { fg: "text-accent-indigo", bg: "var(--color-accent-indigo)" };
  if (score >= 40) return { fg: "text-accent-yellow", bg: "var(--color-accent-yellow)" };
  return { fg: "text-accent-coral", bg: "var(--color-accent-coral)" };
}

const BANDS = [
  { letter: "A", range: "80–100", token: "var(--color-accent-green)", soft: "var(--color-accent-green-soft)" },
  { letter: "B", range: "60–79", token: "var(--color-accent-indigo)", soft: "var(--color-accent-indigo-soft)" },
  { letter: "C", range: "40–59", token: "var(--color-accent-yellow)", soft: "var(--color-accent-yellow-soft)" },
  { letter: "D", range: "20–39", token: "var(--color-accent-rose)", soft: "var(--color-accent-rose-soft)" },
  { letter: "E", range: "0–19", token: "var(--color-accent-coral)", soft: "var(--color-accent-coral-soft)" },
] as const;

function bandOf(score: number) {
  if (score >= 80) return 0;
  if (score >= 60) return 1;
  if (score >= 40) return 2;
  if (score >= 20) return 3;
  return 4;
}

type KpiPreset = { icon: React.ReactNode; iconClass: string; sub: string };
function kpiPresetFor(label: string): KpiPreset {
  const l = label.toLowerCase();
  if (l.startsWith("graded")) {
    return { icon: <CheckCircle2 className="h-4 w-4" />, iconClass: "bg-accent-green-soft text-accent-green", sub: "attempts scored" };
  }
  if (l.startsWith("to grade")) {
    return { icon: <Clock className="h-4 w-4" />, iconClass: "bg-accent-yellow-soft text-accent-yellow", sub: "pending review" };
  }
  if (l.startsWith("upcoming")) {
    return { icon: <CalendarDays className="h-4 w-4" />, iconClass: "bg-accent-indigo-soft text-accent-indigo", sub: "next 14 days" };
  }
  return { icon: <CheckCircle2 className="h-4 w-4" />, iconClass: "bg-muted text-muted-foreground", sub: "" };
}

export function AssessmentPerformanceCard({
  value,
  delta,
  mode,
  rows,
  gradeBandInputs,
  bellSeries,
  chips,
  sectionsBySubject,
}: {
  value: number;
  delta: number | null;
  mode: "all" | "single";
  rows: PerfRow[];
  gradeBandInputs: GradeBandInput[];
  bellSeries?: BellSeries[];
  chips: Array<{ label: string; value: string | number }>;
  sectionsBySubject?: Record<string, Array<{ key: string; sectionName: string; avg: number }>>;
}) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const counts = [0, 0, 0, 0, 0];
  for (const s of gradeBandInputs) counts[bandOf(s.avgScore)]++;
  const total = gradeBandInputs.length;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Assessment performance</div>
            <div className="mt-2 flex items-baseline gap-3">
              <div className="text-4xl font-semibold tabular-nums">{value}%</div>
              <Delta value={delta} />
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {total} student{total === 1 ? "" : "s"} graded · grade distribution below
            </div>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-green-soft text-accent-green">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Bell curve hero */}
        <div className="mt-4">
          {total > 0 ? (
            <GradeBandBellCurve students={gradeBandInputs} bare series={bellSeries} />
          ) : (
            <div className="flex h-[180px] items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              No graded assessments yet
            </div>
          )}
        </div>

        {/* Grade band cards */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {BANDS.map((b, i) => {
            const count = counts[i];
            const pct = total ? Math.round((count / total) * 100) : 0;
            return (
              <div
                key={b.letter}
                className="rounded-lg border bg-card p-2.5"
              >
                <div className="flex items-start justify-between">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-md text-lg font-bold"
                    style={{ background: b.soft, color: b.token }}
                  >
                    {b.letter}
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-semibold leading-none tabular-nums">{count}</div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">{pct}%</div>
                  </div>
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: b.token }} />
                </div>
                <div className="mt-1.5 text-[10px] text-muted-foreground tabular-nums">{b.range}</div>
              </div>
            );
          })}
        </div>

        {/* Mode-aware ranking */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="uppercase tracking-wide text-muted-foreground">
              {mode === "all" ? "By subject" : "By section"}
            </span>
            {sorted.length > 1 && (
              <div className="flex gap-1">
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
            <ul className="space-y-1.5">
              {sorted.slice(0, 5).map((r) => {
                const acc = bandAccent(r.value);
                const sections = sectionsBySubject?.[r.key] ?? [];
                const canExpand = mode === "all" && sections.length > 0;
                const isOpen = expanded.has(r.key);
                return (
                  <li key={r.key}>
                    <div className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-muted/40">
                      {canExpand ? (
                        <button
                          type="button"
                          onClick={() => toggle(r.key)}
                          aria-expanded={isOpen}
                          aria-label={isOpen ? "Collapse" : "Expand"}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                        >
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      ) : (
                        <span className="h-5 w-5 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{r.label}</div>
                        {r.sublabel && (
                          <div className="truncate text-[10px] text-muted-foreground">{r.sublabel}</div>
                        )}
                      </div>
                      <div className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-muted sm:block">
                        <div className="h-full rounded-full" style={{ width: `${Math.max(2, r.value)}%`, background: acc.bg }} />
                      </div>
                      <div className={cn("w-10 shrink-0 text-right text-sm font-semibold tabular-nums", acc.fg)}>
                        {r.value}%
                      </div>
                    </div>
                    {canExpand && isOpen && (
                      <ul className="mt-1 space-y-1 pl-8">
                        {sections.map((s) => {
                          const sacc = bandAccent(s.avg);
                          return (
                            <li key={s.key} className="flex items-center gap-2 rounded-md px-1 py-1">
                              <div className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{s.sectionName}</div>
                              <div className="hidden h-1 w-24 overflow-hidden rounded-full bg-muted sm:block">
                                <div className="h-full rounded-full" style={{ width: `${Math.max(2, s.avg)}%`, background: sacc.bg }} />
                              </div>
                              <div className={cn("w-10 shrink-0 text-right text-xs font-semibold tabular-nums", sacc.fg)}>
                                {Math.round(s.avg)}%
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* KPI tiles */}
        {chips && chips.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {chips.map((c) => {
              const p = kpiPresetFor(c.label);
              return (
                <div key={c.label} className="flex items-center gap-3 rounded-lg border bg-card p-3.5">
                  <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", p.iconClass)}>
                    {p.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{c.label}</div>
                    {p.sub && <div className="truncate text-xs text-muted-foreground">{p.sub}</div>}
                  </div>
                  <div className="text-2xl font-semibold tabular-nums leading-none">{c.value}</div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
