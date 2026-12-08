import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { GradeBandInput } from "./GradeBandCards";

const BANDS = [
  { letter: "E", min: 0, max: 20, token: "var(--color-accent-coral)" },
  { letter: "D", min: 20, max: 40, token: "var(--color-accent-rose)" },
  { letter: "C", min: 40, max: 60, token: "var(--color-accent-yellow)" },
  { letter: "B", min: 60, max: 80, token: "var(--color-accent-indigo)" },
  { letter: "A", min: 80, max: 100, token: "var(--color-accent-green)" },
] as const;

const SERIES_COLORS = [
  "var(--color-accent-indigo)",
  "var(--color-accent-green)",
  "var(--color-accent-coral)",
  "var(--color-accent-purple)",
  "var(--color-accent-yellow)",
  "var(--color-accent-rose)",
];

function bandIndex(score: number) {
  if (score >= 80) return 4;
  if (score >= 60) return 3;
  if (score >= 40) return 2;
  if (score >= 20) return 1;
  return 0;
}

// SVG dims
const W = 600;
const H = 180;
const PAD_X = 16;
const PAD_TOP = 12;
const PAD_BOTTOM = 36;
const PLOT_W = W - PAD_X * 2;
const PLOT_H = H - PAD_TOP - PAD_BOTTOM;
const BASE_Y = PAD_TOP + PLOT_H;

function xFromScore(score: number) {
  return PAD_X + (score / 100) * PLOT_W;
}

function meanStd(scores: number[]) {
  if (scores.length === 0) return { mean: 50, stddev: 16 };
  const mean = scores.reduce((s, x) => s + x, 0) / scores.length;
  const variance = scores.reduce((s, x) => s + (x - mean) ** 2, 0) / scores.length;
  const stddev = Math.max(8, Math.min(22, Math.sqrt(variance) || 14));
  return { mean, stddev };
}

function gaussY(score: number, mean: number, stddev: number) {
  return Math.exp(-((score - mean) ** 2) / (2 * stddev * stddev));
}

function buildStroke(mean: number, stddev: number) {
  const STEPS = 120;
  const samples: Array<{ x: number; y: number }> = [];
  let maxY = 0;
  for (let i = 0; i <= STEPS; i++) {
    const score = (i / STEPS) * 100;
    const y = gaussY(score, mean, stddev);
    if (y > maxY) maxY = y;
    samples.push({ x: xFromScore(score), y });
  }
  let d = "";
  samples.forEach((p, i) => {
    const y = BASE_Y - (p.y / maxY) * PLOT_H * 0.92;
    d += `${i === 0 ? "M" : "L"} ${p.x} ${y} `;
  });
  return d;
}

function percentileAtOrBelow(scores: number[], cursor: number) {
  if (scores.length === 0) return 0;
  let n = 0;
  for (const s of scores) if (s <= cursor) n++;
  return Math.round((n / scores.length) * 100);
}

export interface BellSeries {
  key: string;
  label: string;
  scores: number[];
}

export function GradeBandBellCurve({
  students,
  bare = false,
  series,
}: {
  students: GradeBandInput[];
  bare?: boolean;
  series?: BellSeries[];
}) {
  const total = students.length;
  const counts = [0, 0, 0, 0, 0];
  for (const s of students) counts[bandIndex(s.avgScore)]++;

  const { mean, stddev } = meanStd(students.map((s) => s.avgScore));

  // Sample combined curve
  const STEPS = 120;
  const samples: { x: number; y: number; score: number }[] = [];
  let maxY = 0;
  for (let i = 0; i <= STEPS; i++) {
    const score = (i / STEPS) * 100;
    const y = gaussY(score, mean, stddev);
    if (y > maxY) maxY = y;
    samples.push({ x: xFromScore(score), y, score });
  }
  const curve = samples.map((s) => ({
    x: s.x,
    y: BASE_Y - (s.y / maxY) * PLOT_H * 0.92,
    score: s.score,
  }));
  const combinedYAt = (score: number) =>
    BASE_Y - (gaussY(score, mean, stddev) / maxY) * PLOT_H * 0.92;

  function bandPath(lo: number, hi: number) {
    const pts = curve.filter((p) => p.score >= lo && p.score <= hi);
    if (pts.length < 2) return "";
    const xLo = xFromScore(lo);
    const xHi = xFromScore(hi);
    let d = `M ${xLo} ${BASE_Y} L ${xLo} ${combinedYAt(lo)}`;
    for (const p of pts) d += ` L ${p.x} ${p.y}`;
    d += ` L ${xHi} ${combinedYAt(hi)} L ${xHi} ${BASE_Y} Z`;
    return d;
  }

  function bandStroke(lo: number, hi: number) {
    const pts = curve.filter((p) => p.score >= lo && p.score <= hi);
    if (pts.length < 2) return "";
    let d = `M ${xFromScore(lo)} ${combinedYAt(lo)}`;
    for (const p of pts) d += ` L ${p.x} ${p.y}`;
    d += ` L ${xFromScore(hi)} ${combinedYAt(hi)}`;
    return d;
  }

  const validSeries = (series ?? []).filter((s) => s.scores.length > 0);
  const canCompare = validSeries.length >= 2;
  const [mode, setMode] = useState<"combined" | "compare">("combined");
  const active = canCompare && mode === "compare";

  const seriesWithStats = validSeries.slice(0, 6).map((s, i) => {
    const ms = meanStd(s.scores);
    return {
      ...s,
      color: SERIES_COLORS[i % SERIES_COLORS.length],
      mean: ms.mean,
      stddev: ms.stddev,
      n: s.scores.length,
    };
  });

  const allKeys = seriesWithStats.map((s) => s.key);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set(allKeys));
  const keysSig = allKeys.join("|");
  useEffect(() => {
    setSelectedKeys((prev) => {
      const valid = new Set(allKeys);
      const next = new Set<string>();
      // Keep previously selected keys that still exist.
      for (const k of prev) if (valid.has(k)) next.add(k);
      // Add new keys (default to selected) only if user hadn't intentionally cleared everything.
      if (prev.size > 0) for (const k of allKeys) if (!prev.has(k)) next.add(k);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSig]);
  const activeSeries = seriesWithStats.filter((s) => selectedKeys.has(s.key));
  const toggleKey = (k: string) =>
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  // Series max-Y for vertical scaling
  const seriesMaxY = seriesWithStats.map((s) => {
    let m = 0;
    for (let i = 0; i <= STEPS; i++) {
      const score = (i / STEPS) * 100;
      const y = gaussY(score, s.mean, s.stddev);
      if (y > m) m = y;
    }
    return m;
  });
  const seriesYAt = (i: number, score: number) => {
    const s = seriesWithStats[i];
    return BASE_Y - (gaussY(score, s.mean, s.stddev) / seriesMaxY[i]) * PLOT_H * 0.92;
  };

  // Hover state
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [hover, setHover] = useState<{ score: number; pct: number } | null>(null);

  function handleMove(clientX: number) {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    const clamped = Math.max(0, Math.min(1, ratio));
    setHover({ score: Math.round(clamped * 100), pct: clamped * 100 });
  }

  const hoverScore = hover?.score ?? null;
  const hoverBandIdx = hoverScore != null ? bandIndex(hoverScore) : null;
  const hoverBand = hoverBandIdx != null ? BANDS[hoverBandIdx] : null;
  // Bands array is ordered E..A, indexes match counts.
  const bandCount = hoverBandIdx != null ? counts[hoverBandIdx] : 0;
  const overallPercentile = hoverScore != null ? percentileAtOrBelow(students.map((s) => s.avgScore), hoverScore) : 0;

  const seriesAtCursor = hoverScore != null
    ? activeSeries
        .map((s) => {
          const i = seriesWithStats.indexOf(s);
          return {
            ...s,
            density: gaussY(hoverScore, s.mean, s.stddev),
            pctile: percentileAtOrBelow(s.scores, hoverScore),
            dotY: seriesYAt(i, hoverScore),
          };
        })
        .sort((a, b) => b.density - a.density)
    : [];

  const svg = (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      className="block h-[180px]"
      preserveAspectRatio="none"
      role="img"
      aria-label="Grade distribution bell curve"
    >
      <line x1={PAD_X} x2={W - PAD_X} y1={BASE_Y} y2={BASE_Y} stroke="var(--color-border)" strokeWidth={1} />
      {BANDS.map((b) => (
        <g key={b.letter}>
          <path d={bandPath(b.min, b.max)} fill={b.token} fillOpacity={active ? 0.1 : 0.32} />
          <path
            d={bandStroke(b.min, b.max)}
            fill="none"
            stroke={b.token}
            strokeWidth={2}
            strokeLinejoin="round"
            opacity={active ? 0.25 : 1}
          />
        </g>
      ))}
      {active &&
        activeSeries.map((s) => (
          <path
            key={s.key}
            d={buildStroke(s.mean, s.stddev)}
            fill="none"
            stroke={s.color}
            strokeWidth={2.25}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      {[20, 40, 60, 80].map((s) => (
        <line key={s} x1={xFromScore(s)} x2={xFromScore(s)} y1={PAD_TOP} y2={BASE_Y} stroke="var(--color-border)" strokeDasharray="2 3" strokeWidth={1} />
      ))}
      {BANDS.map((b, i) => {
        const cx = (xFromScore(b.min) + xFromScore(b.max)) / 2;
        const count = counts[i];
        const pct = total ? Math.round((count / total) * 100) : 0;
        return (
          <g key={`label-${b.letter}`}>
            <text x={cx} y={BASE_Y + 16} textAnchor="middle" fontSize={13} fontWeight={700} fill={b.token}>{b.letter}</text>
            <text x={cx} y={BASE_Y + 30} textAnchor="middle" fontSize={10} fill="var(--color-muted-foreground)">
              {count} · {pct}%
            </text>
          </g>
        );
      })}

      {/* Hover hairline + dots */}
      {hoverScore != null && (
        <g pointerEvents="none">
          <line
            x1={xFromScore(hoverScore)}
            x2={xFromScore(hoverScore)}
            y1={PAD_TOP}
            y2={BASE_Y}
            stroke="var(--color-foreground)"
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          {!active && (
            <circle
              cx={xFromScore(hoverScore)}
              cy={combinedYAt(hoverScore)}
              r={3.5}
              fill={hoverBand?.token ?? "var(--color-foreground)"}
              stroke="var(--color-background)"
              strokeWidth={1.5}
            />
          )}
          {active &&
            seriesAtCursor.map((s) => (
              <circle
                key={`dot-${s.key}`}
                cx={xFromScore(hoverScore)}
                cy={s.dotY}
                r={3}
                fill={s.color}
                stroke="var(--color-background)"
                strokeWidth={1.5}
              />
            ))}
        </g>
      )}
    </svg>
  );

  // Tooltip position with edge clamping
  const tooltipLeftPct = hover ? Math.max(4, Math.min(96, hover.pct)) : 0;
  const tooltipTransform = hover
    ? hover.pct < 25
      ? "translate(0, 0)"
      : hover.pct > 75
        ? "translate(-100%, 0)"
        : "translate(-50%, 0)"
    : "";

  const content = (
    <>
      {canCompare && (
        <div className="mb-2 flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
            {mode === "compare" ? "Comparison overlay" : "Overall distribution"}
          </div>
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode("combined")}
              className={cn(
                "rounded px-2 py-0.5 transition",
                mode === "combined" ? "bg-background font-medium shadow-sm" : "text-muted-foreground",
              )}
            >
              Combined
            </button>
            <button
              type="button"
              onClick={() => setMode("compare")}
              className={cn(
                "rounded px-2 py-0.5 transition",
                mode === "compare" ? "bg-background font-medium shadow-sm" : "text-muted-foreground",
              )}
            >
              Compare
            </button>
          </div>
        </div>
      )}

      <div
        ref={wrapRef}
        className="relative"
        onMouseMove={(e) => handleMove(e.clientX)}
        onMouseLeave={() => setHover(null)}
        onTouchMove={(e) => e.touches[0] && handleMove(e.touches[0].clientX)}
        onTouchEnd={() => setHover(null)}
      >
        {svg}
        {hover && hoverBand && (
          <div
            className="pointer-events-none absolute z-10 w-[260px] rounded-lg border bg-popover p-2.5 text-popover-foreground shadow-md"
            style={{ left: `${tooltipLeftPct}%`, top: 4, transform: tooltipTransform }}
          >
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ background: hoverBand.token }}
              />
              <span className="text-xs font-semibold tabular-nums">
                A score of {hover.score} — grade {hoverBand.letter}
              </span>
            </div>

            {!active ? (
              <div className="mt-2 space-y-1 text-[11px] leading-snug">
                <div>
                  <span className="font-semibold tabular-nums">{bandCount}</span>{" "}
                  student{bandCount === 1 ? "" : "s"} earned grade {hoverBand.letter}
                  <span className="text-muted-foreground">
                    {" "}
                    ({total ? Math.round((bandCount / total) * 100) : 0}% of the class)
                  </span>
                </div>
                <div>
                  <span className="font-semibold tabular-nums">{overallPercentile}%</span>{" "}
                  of students scored <span className="tabular-nums">{hover.score}</span> or below
                </div>
                <div className="text-muted-foreground">
                  Class average: <span className="font-semibold tabular-nums text-foreground">{Math.round(mean)}</span>
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-2 text-[11px] leading-snug">
                {seriesAtCursor.map((s, i) => (
                  <div key={s.key}>
                    {i === 0 && seriesAtCursor.length > 1 && (
                      <div className="mb-1 inline-block rounded bg-muted px-1 py-px text-[9px] uppercase tracking-wide text-foreground">
                        Most students near here
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-1.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                      <span className="truncate font-semibold">{s.label}</span>
                      <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
                        {s.n} · avg {Math.round(s.mean)}
                      </span>
                    </div>
                    <div className="ml-4 text-muted-foreground">
                      <span className="tabular-nums">{s.pctile}%</span> scored{" "}
                      <span className="tabular-nums">{hover.score}</span> or below
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {active && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {selectedKeys.size === 0
                ? "Select at least one subject to compare"
                : `Comparing ${selectedKeys.size} of ${seriesWithStats.length}`}
            </div>
            <div className="flex gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set(allKeys))}
                className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                Select all
              </button>
              <span className="text-muted-foreground">·</span>
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                Deselect all
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-2 gap-y-1">
            {seriesWithStats.map((s) => {
              const on = selectedKeys.has(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleKey(s.key)}
                  aria-pressed={on}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] transition",
                    on ? "bg-background" : "bg-muted/40 opacity-50",
                  )}
                >
                  <span
                    className="inline-block h-0.5 w-3 rounded-full"
                    style={{ background: s.color }}
                  />
                  <span className="font-medium">{s.label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {s.n} · avg {Math.round(s.mean)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  if (bare) return <div>{content}</div>;
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">{content}</CardContent>
    </Card>
  );
}
