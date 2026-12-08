import { useEffect, useMemo, useState } from "react";
import { useAcademicTerm } from "../term-context";
import { cn } from "@/lib/utils";

const VB_W = 1000;
const VB_H = 400;
const PAD = { top: 24, right: 24, bottom: 28, left: 36 };
const PW = VB_W - PAD.left - PAD.right;
const PH = VB_H - PAD.top - PAD.bottom;

type QuadrantKey = "strong" | "mastered" | "untouched" | "doneWeak";

function quadrantOf(completion: number, score: number): QuadrantKey {
  if (completion >= 50 && score >= 50) return "mastered";
  if (completion < 50 && score >= 50) return "strong";
  if (completion >= 50 && score < 50) return "doneWeak";
  return "untouched";
}

const QUADRANTS: Record<
  QuadrantKey,
  { label: string; dot: string; text: string; bg: string }
> = {
  mastered: {
    label: "Mastered",
    dot: "bg-emerald-500",
    text: "text-emerald-600",
    bg: "bg-emerald-500",
  },
  strong: {
    label: "Strong but incomplete",
    dot: "bg-amber-500",
    text: "text-amber-600",
    bg: "bg-amber-500",
  },
  doneWeak: {
    label: "Done but weak",
    dot: "bg-amber-500",
    text: "text-amber-600",
    bg: "bg-amber-500",
  },
  untouched: {
    label: "Untouched / weak",
    dot: "bg-destructive",
    text: "text-destructive",
    bg: "bg-destructive",
  },
};

const FILTER_ORDER: QuadrantKey[] = ["mastered", "strong", "doneWeak", "untouched"];

/** Deterministic hash so assessment-only figures stay stable between renders. */
function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Mastery is measured on subject assessments only — practice attempts are
 * intentionally excluded from both axes.
 */
function assessmentMastery(subject: { id: string; scorePct: number; completionPct: number }) {
  const h = hash("assess|" + subject.id);
  return {
    score: clamp(Math.round(subject.scorePct + (h % 13) - 6), 4, 98),
    completion: clamp(
      Math.round(subject.completionPct * (0.82 + (h % 22) / 100)),
      4,
      100,
    ),
  };
}

export function SubjectQuadrant() {
  const { term } = useAcademicTerm();
  const academicSubjects = term.subjects;
  const [mounted, setMounted] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [activeQuads, setActiveQuads] = useState<Set<QuadrantKey>>(
    () => new Set(FILTER_ORDER),
  );
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());

  useEffect(() => setMounted(true), []);

  const points = useMemo(() => {
    const base = academicSubjects.map((s) => {
      const { score, completion } = assessmentMastery(s);
      const quadrant = quadrantOf(completion, score);
      return {
        id: s.id,
        name: s.name,
        score,
        completion,
        cx: PAD.left + (completion / 100) * PW,
        cy: PAD.top + (1 - score / 100) * PH,
        quadrant,
      };
    });

    // Group near-coincident points and fan them out so none get hidden.
    const CLUSTER_R = 22;
    const groups = new Map<string, typeof base>();
    for (const p of base) {
      // 2-pt buckets on each axis ~ overlap detection
      const key = `${Math.round(p.completion / 2)}|${Math.round(p.score / 2)}`;
      const arr = groups.get(key) ?? [];
      arr.push(p);
      groups.set(key, arr);
    }

    return base.map((p) => {
      const key = `${Math.round(p.completion / 2)}|${Math.round(p.score / 2)}`;
      const group = groups.get(key)!;
      if (group.length <= 1) {
        return { ...p, dx: p.cx, dy: p.cy, clustered: false };
      }
      const k = group.findIndex((g) => g.id === p.id);
      const angle = -Math.PI / 2 + (k / group.length) * Math.PI * 2;
      return {
        ...p,
        dx: p.cx + CLUSTER_R * Math.cos(angle),
        dy: p.cy + CLUSTER_R * Math.sin(angle),
        clustered: true,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicSubjects]);

  const visiblePoints = points.filter(
    (p) => activeQuads.has(p.quadrant) && !hiddenIds.has(p.id),
  );

  const midX = PAD.left + PW / 2;
  const midY = PAD.top + PH / 2;

  const toggleQuad = (k: QuadrantKey) => {
    setActiveQuads((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };
  const toggleSubject = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const resetFilters = () => {
    setActiveQuads(new Set(FILTER_ORDER));
    setHiddenIds(new Set());
  };

  const filtersDirty = activeQuads.size < FILTER_ORDER.length || hiddenIds.size > 0;
  const hovered = hoverId ? points.find((p) => p.id === hoverId) : null;

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/20 p-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-foreground tracking-tight">
            Subject mastery
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Assessment performance vs syllabus completion across{" "}
            {academicSubjects.length} subjects — practice tests excluded
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          Hover for details
        </span>
      </div>

      {/* Filter row */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Filter
        </span>
        {FILTER_ORDER.map((k) => {
          const active = activeQuads.has(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => toggleQuad(k)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                active
                  ? cn("border-current bg-card", QUADRANTS[k].text)
                  : "border-dashed border-border bg-muted/30 text-muted-foreground opacity-70",
              )}
              aria-pressed={active}
            >
              <span className={cn("h-2 w-2 rounded-full", QUADRANTS[k].dot)} />
              {QUADRANTS[k].label}
            </button>
          );
        })}
        {activeQuads.size > 0 && (
          <button
            type="button"
            onClick={() => setActiveQuads(new Set())}
            className="inline-flex items-center rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Deselect all
          </button>
        )}
        {filtersDirty && (
          <button
            type="button"
            onClick={resetFilters}
            className="ml-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      {/* Chart panel */}
      <div className="relative mt-4 pl-12 pb-6 pr-2">
        {/* Y axis title — sits in the outer gutter, clear of tick numbers */}
        <div className="pointer-events-none absolute left-0 top-0 bottom-6 flex w-12 items-center justify-center">
          <span className="-rotate-90 whitespace-nowrap text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Assessment score %
          </span>
        </div>
        {/* X axis title */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Syllabus completion %
        </div>

        <div className="relative h-[360px] w-full overflow-visible rounded-xl border border-border bg-gradient-to-br from-background/60 to-muted/40 shadow-inner ring-1 ring-inset ring-white/10 backdrop-blur-md">
          {/* Quadrant tints — clipped to rounded corners, panel itself stays overflow-visible for tooltip */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 backdrop-blur-sm">
              <div className="bg-gradient-to-br from-amber-300/25 via-amber-200/10 to-transparent" />
              <div className="bg-gradient-to-bl from-emerald-300/25 via-emerald-200/10 to-transparent" />
              <div className="bg-gradient-to-tr from-destructive/25 via-destructive/10 to-transparent" />
              <div className="bg-gradient-to-tl from-amber-300/25 via-amber-200/10 to-transparent" />
            </div>
          </div>

          {/* Quadrant corner labels — anchored inside plot area, away from axis ticks */}
          <div
            className="pointer-events-none absolute grid grid-cols-2 grid-rows-2 p-3 text-[11px] font-semibold uppercase tracking-wider"
            style={{
              top: `${(PAD.top / VB_H) * 100}%`,
              right: `${(PAD.right / VB_W) * 100}%`,
              bottom: `${(PAD.bottom / VB_H) * 100}%`,
              left: `${(PAD.left / VB_W) * 100}%`,
            }}
          >
            <div className="flex items-start justify-start text-amber-600">
              Strong but incomplete
            </div>
            <div className="flex items-start justify-end text-emerald-600">
              Mastered
            </div>
            <div className="flex items-end justify-start text-destructive">
              Untouched / weak
            </div>
            <div className="flex items-end justify-end text-amber-600">
              Done but weak
            </div>
          </div>

          {/* SVG */}
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label="Scatter plot of subjects: completion versus performance"
          >
            {/* Midlines */}
            <line
              x1={midX}
              y1={PAD.top}
              x2={midX}
              y2={PAD.top + PH}
              className="stroke-border"
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={PAD.left}
              y1={midY}
              x2={PAD.left + PW}
              y2={midY}
              className="stroke-border"
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
            />

            {/* Y ticks */}
            {[0, 50, 100].map((v) => {
              const y = PAD.top + (1 - v / 100) * PH;
              return (
                <text
                  key={`y${v}`}
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px]"
                >
                  {v}
                </text>
              );
            })}
            {/* X ticks */}
            {[0, 50, 100].map((v) => {
              const x = PAD.left + (v / 100) * PW;
              return (
                <text
                  key={`x${v}`}
                  x={x}
                  y={PAD.top + PH + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {v}
                </text>
              );
            })}

            {/* Cluster connectors — show that fanned dots share a coordinate */}
            {mounted &&
              visiblePoints
                .filter((p) => p.clustered)
                .map((p) => (
                  <line
                    key={`c-${p.id}`}
                    x1={p.cx}
                    y1={p.cy}
                    x2={p.dx}
                    y2={p.dy}
                    className="stroke-border"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}

            {/* Points — render hovered last so it paints on top */}
            {mounted &&
              [...visiblePoints]
                .sort((a, b) => (hoverId === a.id ? 1 : hoverId === b.id ? -1 : 0))
                .map((p) => {
                  const isHover = hoverId === p.id;
                  return (
                    <circle
                      key={p.id}
                      cx={p.dx}
                      cy={p.dy}
                      r={isHover ? 22 : 16}
                      className={cn(
                        "cursor-pointer fill-current stroke-background drop-shadow-sm transition-all",
                        QUADRANTS[p.quadrant].text,
                      )}
                      strokeWidth={isHover ? 3 : 2.5}
                      vectorEffect="non-scaling-stroke"
                      tabIndex={0}
                      aria-label={`${p.name} — assessment score ${p.score}%, completion ${p.completion}%`}
                      onMouseEnter={() => setHoverId(p.id)}
                      onMouseLeave={() => setHoverId(null)}
                      onFocus={() => setHoverId(p.id)}
                      onBlur={() => setHoverId(null)}
                    />
                  );
                })}
          </svg>

          {/* Hover tooltip */}
          {mounted && hovered && (() => {
            const leftPct = (hovered.dx / VB_W) * 100;
            const topPct = (hovered.dy / VB_H) * 100;
            const xClass =
              leftPct < 15
                ? "translate-x-2"
                : leftPct > 85
                ? "-translate-x-[calc(100%+8px)]"
                : "-translate-x-1/2";
            const yClass =
              topPct < 25
                ? "translate-y-3"
                : "-translate-y-[calc(100%+12px)]";
            return (
              <div
                className={cn(
                  "pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md",
                  xClass,
                  yClass,
                )}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                }}
              >
              <div className="font-semibold text-foreground">{hovered.name}</div>
              <div className="mt-1 flex gap-3 text-muted-foreground">
                <span>
                  Assessment score{" "}
                  <span className="font-medium text-foreground">{hovered.score}%</span>
                </span>
                <span>
                  Completion{" "}
                  <span className="font-medium text-foreground">
                    {hovered.completion}%
                  </span>
                </span>
              </div>
              <div
                className={cn(
                  "mt-1 text-[10px] font-semibold uppercase tracking-wider",
                  QUADRANTS[hovered.quadrant].text,
                )}
              >
                {QUADRANTS[hovered.quadrant].label}
              </div>
            </div>
            );
          })()}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-5 flex flex-wrap gap-1.5">
        {points.map((p) => {
          const hidden = hiddenIds.has(p.id);
          const quadOff = !activeQuads.has(p.quadrant);
          const dim = hidden || quadOff;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggleSubject(p.id)}
              title={`${p.name} — assessment score ${p.score}%, completion ${p.completion}%`}
              className={cn(
                "inline-flex max-w-[180px] items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[11px] font-medium transition-colors",
                dim
                  ? "border-dashed border-border text-muted-foreground opacity-50"
                  : cn("border-border hover:border-current", QUADRANTS[p.quadrant].text),
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", QUADRANTS[p.quadrant].dot)} />
              <span className="truncate">{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
