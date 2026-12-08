import { useMemo, useState, useEffect } from "react";
import { Target, ChevronRight, Info, Dumbbell } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { getAcademicSubjectDetail } from "./subject-detail";
import {
  BLOOM_AXES,
  BLOOM_DESCRIPTIONS,
  getAcademicBloomRadar,
  getBloomOverall,
  getBloomSignal,
  getBloomStatus,
  getWeakestAxis,
  type BloomAxis,
  type BloomStatus,
} from "./bloom-data";


const STATUS_COLOR: Record<BloomStatus, string> = {
  "on-track": "var(--color-accent-green, #16a34a)",
  close: "var(--color-accent-yellow, #ca8a04)",
  gap: "var(--color-accent-rose, #e11d48)",
};

const STATUS_LABEL: Record<BloomStatus, string> = {
  "on-track": "On track",
  close: "Close",
  gap: "Gap",
};

export function AcademicSubjectBloomRadar({ subjectId }: { subjectId: string }) {
  const detail = getAcademicSubjectDetail(subjectId);
  const data = useMemo(() => getAcademicBloomRadar(subjectId), [subjectId]);
  const hasData = data.some((d) => d.value > 0);
  const overall = getBloomOverall(subjectId);
  const weakest = useMemo(
    () => (hasData ? getWeakestAxis(subjectId) : BLOOM_AXES[0]),
    [subjectId, hasData],
  );
  const [selected, setSelected] = useState<BloomAxis>(weakest);

  useEffect(() => {
    setSelected(weakest);
  }, [weakest]);

  const active = data.find((d) => d.axis === selected)!;
  const activeStatus = getBloomStatus(active);
  const signal = getBloomSignal(subjectId, selected);


  // Keyboard nav
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      const i = BLOOM_AXES.indexOf(selected);
      const next =
        e.key === "ArrowRight"
          ? BLOOM_AXES[Math.min(BLOOM_AXES.length - 1, i + 1)]
          : BLOOM_AXES[Math.max(0, i - 1)];
      setSelected(next);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const weakestDelta = hasData
    ? data.find((d) => d.axis === weakest)!.value -
      data.find((d) => d.axis === weakest)!.target
    : 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-base font-semibold text-foreground">
            Skill Level Breakdown (Bloom's Taxonomy)
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Your cognitive depth
            {detail ? ` on ${detail.subject.name}` : ""}, from recall to
            judgment.
          </div>
        </div>
        {hasData && (
          <div className="flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1.5 text-xs">
            <Target className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Overall mastery</span>
            <span className="font-semibold text-foreground tabular-nums">
              {overall}%
            </span>
            <span className="mx-1 text-border">·</span>
            <span className="text-muted-foreground">Weakest</span>
            <span
              className="font-semibold tabular-nums"
              style={{ color: STATUS_COLOR[getBloomStatus(data.find((d) => d.axis === weakest)!)] }}
            >
              {weakest} ({weakestDelta > 0 ? "+" : ""}
              {weakestDelta})
            </span>
          </div>
        )}
      </div>

      {!hasData ? (
        <div className="mt-4 rounded-md bg-muted/40 p-6 text-center text-xs text-muted-foreground">
          Attempt practice or assessments to see your Bloom's Taxonomy breakdown.
        </div>
      ) : (
        <>
          {/* Staircase */}
          <Staircase
            data={data}
            selected={selected}
            onSelect={setSelected}
          />

          {/* Coaching panel */}
          <div
            key={selected}
            className="mt-5 rounded-xl border border-border bg-background/40 p-5 animate-in fade-in-0 duration-200"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  background: `color-mix(in oklab, ${STATUS_COLOR[activeStatus]} 15%, transparent)`,
                  color: STATUS_COLOR[activeStatus],
                }}
              >
                {STATUS_LABEL[activeStatus]}
              </span>
              <span className="text-base font-semibold text-foreground">
                {active.axis}
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {active.value}%
                </span>
                {" · target "}
                {active.target}%
              </span>
              <span className="ml-auto text-[11px] text-muted-foreground">
                Use ← → to move
              </span>
            </div>

            {signal.headline && (
              <p className="mt-3 text-sm text-foreground">{signal.headline}</p>
            )}

            {/* What this level means */}
            <div className="mt-4 rounded-lg border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  What this level means
                </div>
              </div>
              <p className="mt-2 text-sm text-foreground">
                {BLOOM_DESCRIPTIONS[active.axis]}
              </p>
            </div>

            {/* Practice this skill */}
            <Link
              to="/academic/dashboard/$subjectId/custom-practice"
              params={{ subjectId }}
              search={{
                btl: active.axis,
                autostart: true,
              }}
              className="mt-3 flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 p-4 text-left transition-colors hover:bg-primary/15"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <Dumbbell className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">
                  Practice this skill
                </div>
                <div className="mt-0.5 text-xs leading-snug text-muted-foreground">
                  Auto-generate a short test at {active.axis}-tier across all chapters — one click to start.
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-primary" />
            </Link>

          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Dot color={STATUS_COLOR["on-track"]} /> On track (≥ target)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Dot color={STATUS_COLOR.close} /> Close (within 5%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Dot color={STATUS_COLOR.gap} /> Gap (&gt; 5% below)
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5">
              <svg width="20" height="6" aria-hidden>
                <line
                  x1="0"
                  y1="3"
                  x2="20"
                  y2="3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              </svg>
              Target
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function Dot({ color }: { color: string }) {
  return (
    <span
      className="inline-block h-2 w-2 rounded-full"
      style={{ background: color }}
    />
  );
}


function Staircase({
  data,
  selected,
  onSelect,
}: {
  data: { axis: BloomAxis; value: number; target: number }[];
  selected: BloomAxis;
  onSelect: (a: BloomAxis) => void;
}) {
  const H = 200; // chart height in px
  // Reserve some headroom so 100% doesn't touch the top
  const maxScale = 110;
  const y = (v: number) => (v / maxScale) * H;

  return (
    <div className="mt-5">
      <div
        className="relative rounded-xl border border-border bg-gradient-to-b from-background/40 to-background/10 p-4"
        style={{ paddingTop: 12 }}
      >
        {/* Y grid */}
        <div
          className="pointer-events-none absolute inset-x-4 top-3"
          style={{ height: H }}
        >
          {[0, 25, 50, 75, 100].map((g) => (
            <div
              key={g}
              className="absolute left-0 right-0 flex items-center"
              style={{ bottom: y(g) }}
            >
              <span className="w-8 pr-2 text-right text-[10px] tabular-nums text-muted-foreground/70">
                {g}
              </span>
              <div className="h-px flex-1 bg-border/60" />
            </div>
          ))}
        </div>

        {/* Bars row */}
        <div
          className="relative ml-8 grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
            height: H,
          }}
        >
          {data.map((d, i) => {
            const status = getBloomStatus(d);
            const color = STATUS_COLOR[status];
            const isSelected = d.axis === selected;
            const barH = Math.max(4, y(d.value));
            const targetY = y(d.target);
            return (
              <button
                key={d.axis}
                type="button"
                onClick={() => onSelect(d.axis)}
                className={cn(
                  "group relative flex h-full items-end justify-center rounded-lg outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-primary/40",
                  isSelected ? "bg-primary/5" : "hover:bg-muted/40",
                )}
                aria-pressed={isSelected}
                aria-label={`${d.axis}: ${d.value}% of target ${d.target}%`}
              >
                {/* Target tick line for this column */}
                <div
                  className="pointer-events-none absolute left-2 right-2 border-t border-dashed"
                  style={{
                    bottom: targetY,
                    borderColor: "var(--muted-foreground)",
                    opacity: 0.6,
                  }}
                />
                {/* Value label above bar */}
                <div
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                  style={{
                    bottom: barH + 6,
                    color,
                    background:
                      "color-mix(in oklab, var(--background) 70%, transparent)",
                  }}
                >
                  {d.value}%
                </div>
                {/* Bar */}
                <div
                  className={cn(
                    "w-[64%] max-w-16 rounded-t-md transition-all",
                    isSelected ? "shadow-lg" : "opacity-90 group-hover:opacity-100",
                  )}
                  style={{
                    height: barH,
                    background: `linear-gradient(to top, ${color}, color-mix(in oklab, ${color} 60%, white))`,
                    boxShadow: isSelected
                      ? `0 0 0 2px color-mix(in oklab, ${color} 40%, transparent)`
                      : undefined,
                  }}
                />
                {/* Arrow between steps */}
                {i < data.length - 1 && (
                  <ChevronRight
                    className="pointer-events-none absolute -right-1.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/40"
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* X labels */}
        <div
          className="ml-8 mt-2 grid gap-3"
          style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
        >
          {data.map((d) => {
            const isSelected = d.axis === selected;
            return (
              <button
                key={d.axis}
                type="button"
                onClick={() => onSelect(d.axis)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-md px-1 py-1 text-center transition-colors",
                  isSelected
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "text-[11px] font-semibold uppercase tracking-wide",
                  )}
                >
                  {d.axis}
                </span>
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  target {d.target}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
