import { Lock, User } from "lucide-react";
import { CATEGORIES, isLocked, getOverallScore, getRoleScore, ragColor, type RoleId } from "./readiness-data";


const SIZE = 440;
const CENTER = SIZE / 2;
const R = 170; // outer radius
const RINGS = [0.2, 0.4, 0.6, 0.8, 1.0];
const BAND_LABELS = ["0–20", "20–40", "40–60", "60–80", "80–100"];

function polar(angleDeg: number, radius: number) {
  // 0deg at 12 o'clock, clockwise
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

export function ReadinessRadar({ role = "general" }: { role?: RoleId }) {
  const metrics = CATEGORIES.map((c, i) => {
    const locked = isLocked(c);
    const s = getRoleScore(c.id, role);
    return {
      id: c.id,
      label: c.shortLabel,
      angle: (360 / CATEGORIES.length) * i,
      locked,
      current: s.current,
      target: s.target,
    };
  });


  const toPoints = (key: "current" | "target") =>
    metrics
      .map((m) => {
        const p = polar(m.angle, (m[key] / 100) * R);
        return `${p.x},${p.y}`;
      })
      .join(" ");

  const overall = getOverallScore(role);

  return (
    <div className="relative w-full">
      <div className="relative mx-auto aspect-square w-full max-w-[620px]">
        {/* Frosted glass backdrop disk — flush with outer ring, no shadow halo */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: `${((R * 2) / (SIZE + 100)) * 100}%`,
            height: `${((R * 2) / (SIZE + 100)) * 100}%`,
            background:
              "radial-gradient(circle at 30% 25%, color-mix(in oklab, var(--primary) 3%, white), white 80%)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
          }}
          aria-hidden
        />

        <svg
          viewBox={`-50 -25 ${SIZE + 100} ${SIZE + 50}`}
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label="Readiness radar"
        >
          {/* 5 frosted rings (drawn outer→inner so inner sits on top) */}
          {[...RINGS].reverse().map((f, i) => {
            const opacity = 0.28 - i * 0.05; // outer ~0.28, inner ~0.08
            return (
              <circle
                key={f}
                cx={CENTER}
                cy={CENTER}
                r={R * f}
                fill="color-mix(in oklab, var(--primary) 22%, white)"
                fillOpacity={opacity}
                stroke="none"
              />
            );
          })}


          {/* Spokes */}
          {metrics.map((m) => {
            const p = polar(m.angle, R);
            return (
              <line
                key={`spoke-${m.id}`}
                x1={CENTER}
                y1={CENTER}
                x2={p.x}
                y2={p.y}
                stroke="rgba(120,120,150,0.22)"
                strokeWidth={1}
              />
            );
          })}

          {/* Band labels along 12 o'clock spoke */}
          {RINGS.map((f, i) => {
            const p = polar(0, R * f - 8);
            return (
              <text
                key={`band-${f}`}
                x={p.x + 6}
                y={p.y}
                fontSize={9}
                fill="var(--muted-foreground)"
                style={{ fontVariantNumeric: "tabular-nums" }}
                dominantBaseline="middle"
              >
                {BAND_LABELS[i]}
              </text>
            );
          })}

          {/* Target polygon */}
          <polygon
            points={toPoints("target")}
            fill="var(--chart-4)"
            fillOpacity={0.05}
            stroke="var(--chart-4)"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinejoin="round"
          />

          {/* Current polygon */}
          <polygon
            points={toPoints("current")}
            fill="var(--primary)"
            fillOpacity={0.12}
            stroke="var(--primary)"
            strokeOpacity={0.75}
            strokeWidth={2.25}
            strokeLinejoin="round"
          />



          {/* Current vertex score badges (RAG-colored) */}
          {metrics.map((m) => {
            if (m.locked) return null;
            const p = polar(m.angle, (m.current / 100) * R);
            const color = ragColor(m.current, m.target);
            return (
              <g key={`dot-${m.id}`}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={12}
                  fill={color}
                  stroke="white"
                  strokeWidth={2}
                />
                <text
                  x={p.x}
                  y={p.y}
                  fontSize={10}
                  fontWeight={700}
                  fill="white"
                  textAnchor="middle"
                  dominantBaseline="central"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {m.current}
                </text>
              </g>
            );
          })}


          {/* Locked markers on spoke */}
          {metrics.map((m) => {
            if (!m.locked) return null;
            const p = polar(m.angle, R * 0.65);
            return (
              <g key={`lock-${m.id}`} transform={`translate(${p.x - 7}, ${p.y - 7})`}>
                <rect width={14} height={14} rx={4} fill="rgba(255,255,255,0.85)" stroke="rgba(120,120,150,0.4)" />
                <g transform="translate(2, 2)" stroke="var(--muted-foreground)" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <rect x={1.5} y={4.5} width={7} height={5} rx={1} />
                  <path d="M3 4.5 V3 a2 2 0 0 1 4 0 V4.5" />
                </g>
              </g>
            );
          })}

          {/* Metric labels outside outer ring */}
          {metrics.map((m) => {
            const p = polar(m.angle, R + 22);
            // Adjust anchor based on angle
            const cos = Math.cos(((m.angle - 90) * Math.PI) / 180);
            const anchor = Math.abs(cos) < 0.3 ? "middle" : cos > 0 ? "start" : "end";
            return (
              <text
                key={`label-${m.id}`}
                x={p.x}
                y={p.y}
                fontSize={12}
                fontWeight={600}
                fill="var(--foreground)"
                textAnchor={anchor}
                dominantBaseline="middle"
                opacity={m.locked ? 0.55 : 1}
              >
                {m.locked ? `🔒 ${m.label}` : m.label}
              </text>
            );
          })}
        </svg>

        {/* Center avatar */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white"
            style={{
              border: "1px solid var(--border)",
              boxShadow: "0 4px 14px rgba(80,80,120,0.18)",
            }}
          >
            <User className="h-6 w-6" style={{ color: "var(--primary)" }} />
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#10b981" }} />
          At / above target
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#f59e0b" }} />
          Close to target
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "#ef4444" }} />
          Gap
        </span>

        <span className="inline-flex items-center gap-1.5">
          <svg width="20" height="6" aria-hidden>
            <line x1="0" y1="3" x2="20" y2="3" stroke="var(--chart-4)" strokeWidth="2" strokeDasharray="4 3" />
          </svg>
          Target
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3 w-3" /> Locked (agent not enabled)
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Overall</span>
          <span className="text-sm font-semibold tabular-nums text-foreground">{overall.current}%</span>
          <span className="text-[10px] text-muted-foreground">/ {overall.target}%</span>
        </span>
      </div>
    </div>
  );
}
