/**
 * Answer-depth wheel: a five-sector radial chart showing how a spoken answer
 * scored on each dimension. Selecting a sector reveals the detail card beside
 * it, so a student can move from "68%" to "here is exactly what to fix".
 */
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { DepthComponent, DepthProfile } from "./depth-model";

const SIZE = 400;
const CX = SIZE / 2;
const CY = SIZE / 2;
const INNER = 66;
const OUTER = 146;
const GAP = 2.6;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** Annular sector path between two radii and two angles. */
function sector(from: number, to: number, rIn: number, rOut: number) {
  const a = polar(CX, CY, rOut, from);
  const b = polar(CX, CY, rOut, to);
  const c = polar(CX, CY, rIn, to);
  const d = polar(CX, CY, rIn, from);
  const large = to - from > 180 ? 1 : 0;
  return [
    `M ${a.x} ${a.y}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${b.x} ${b.y}`,
    `L ${c.x} ${c.y}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${d.x} ${d.y}`,
    "Z",
  ].join(" ");
}

function bandColor(v: number) {
  if (v >= 0.85) return "var(--depth-excellent)";
  if (v >= 0.7) return "var(--depth-strong)";
  if (v >= 0.5) return "var(--depth-developing)";
  return "var(--depth-needs-work)";
}

export function DepthWheel({
  profile,
  selectedId,
  onSelect,
  className,
}: {
  profile: DepthProfile;
  selectedId: string;
  onSelect: (c: DepthComponent) => void;
  className?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const step = 360 / profile.components.length;
  const arcs = useMemo(
    () =>
      profile.components.map((c, i) => {
        const from = i * step + GAP / 2;
        const to = (i + 1) * step - GAP / 2;
        const rOut = INNER + (OUTER - INNER) * Math.max(0.12, c.value);
        const mid = polar(CX, CY, OUTER + 31, (from + to) / 2);
        return { c, from, to, rOut, mid };
      }),
    [profile.components, step],
  );

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={cn("h-auto w-full max-w-[280px] select-none overflow-visible sm:max-w-[400px]", className)}
      role="group"
      aria-label="Answer depth by dimension"
      tabIndex={0}
      onKeyDown={(event) => {
        const index = profile.components.findIndex((component) => component.id === selectedId);
        if (index < 0) return;
        const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
        if (!delta) return;
        event.preventDefault();
        onSelect(profile.components[(index + delta + profile.components.length) % profile.components.length]);
      }}
    >
      <defs>
        {arcs.map(({ c }, index) => (
          <radialGradient key={c.id} id={`depth-gradient-${index}`} gradientUnits="userSpaceOnUse" cx={CX} cy={CY} r={OUTER + 14}>
            <stop offset="20%" stopColor={`color-mix(in oklab, ${bandColor(c.value)} 62%, var(--card))`} />
            <stop offset="100%" stopColor={`color-mix(in oklab, ${bandColor(c.value)} 94%, var(--foreground))`} />
          </radialGradient>
        ))}
        <radialGradient id="depth-core" gradientUnits="userSpaceOnUse" cx={CX} cy={CY - 24} r={INNER + 20}>
          <stop offset="0" stopColor="color-mix(in oklab, var(--primary) 13%, var(--card))" />
          <stop offset="1" stopColor="color-mix(in oklab, var(--primary) 3%, var(--card))" />
        </radialGradient>
        <filter id="depth-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {arcs.map(({ c, from, to, rOut, mid }) => {
        const active = c.id === selectedId;
        const hovered = c.id === hoveredId;
        const index = profile.components.findIndex((component) => component.id === c.id);
        const extension = active ? 8 : hovered ? 4 : 0;
        return (
          <g key={c.id}>
            {/* Track showing the full possible depth for this dimension. */}
            <path
              d={sector(from, to, INNER, OUTER)}
              fill={`color-mix(in oklab, ${bandColor(c.value)} 9%, transparent)`}
            />
            <path
              d={sector(from, to, INNER, Math.min(OUTER + extension, rOut + extension))}
              fill={`url(#depth-gradient-${index})`}
              opacity={active ? 1 : hovered ? 0.94 : 0.76}
              filter={active ? "url(#depth-glow)" : undefined}
              className="pointer-events-none transition-opacity"
            />
            {active && <path d={sector(from, to, INNER, OUTER + 8)} fill="none" stroke={bandColor(c.value)} strokeWidth="1.5" opacity="0.65" />}
            <path
              d={sector(from, to, INNER, OUTER + 10)}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelect(c)}
              onMouseEnter={() => setHoveredId(c.id)}
              onMouseLeave={() => setHoveredId(null)}
            />
            <g className="cursor-pointer" onClick={() => onSelect(c)} onMouseEnter={() => setHoveredId(c.id)} onMouseLeave={() => setHoveredId(null)} opacity={active ? 1 : hovered ? 0.85 : 0.65}>
              <text x={mid.x} y={mid.y - 5} textAnchor="middle" className={cn("fill-current text-[9px] font-semibold uppercase", active ? "text-foreground" : "text-muted-foreground")}>{c.label}</text>
              <text x={mid.x} y={mid.y + 11} textAnchor="middle" fill={bandColor(c.value)} className="text-[14px] font-bold tabular-nums">{Math.round(c.value * 100)}</text>
            </g>
          </g>
        );
      })}

      <circle cx={CX} cy={CY} r={INNER - 6} fill="url(#depth-core)" stroke="color-mix(in oklab, var(--primary) 20%, transparent)" />
      <text
        x={CX}
        y={CY + 2}
        textAnchor="middle"
        className="fill-current text-[30px] font-bold tabular-nums text-foreground"
      >
        {profile.overall}
      </text>
      <text
        x={CX}
        y={CY - 22}
        textAnchor="middle"
        className="fill-current text-[8px] font-semibold uppercase text-muted-foreground"
      >
        Answer depth
      </text>
      <text x={CX} y={CY + 23} textAnchor="middle" className="fill-current text-[8px] font-semibold uppercase text-primary">{profile.band}</text>
    </svg>
  );
}
