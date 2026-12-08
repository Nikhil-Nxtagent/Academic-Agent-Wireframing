import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowRight, Lock, type LucideIcon } from "lucide-react";

export type SectionState = "active" | "locked";
export type SectionDecor = "triangles" | "squares" | "hexagons";

type Props = {
  title: string;
  description: string;
  pct: number;
  filled: number;
  total: number;
  summary?: string[];
  emptyCta: string;
  onClick: () => void;
  icon: LucideIcon;
  state?: SectionState;
  lockedHint?: string;
  decor?: SectionDecor;
};

export function SectionCard({
  title,
  description,
  pct,
  filled,
  total,
  onClick,
  state = "active",
  lockedHint,
  decor = "triangles",
}: Props) {
  const locked = state === "locked";

  return (
    <Card
      onClick={locked ? undefined : onClick}
      aria-disabled={locked}
      className={cn(
        "group relative flex h-60 flex-col overflow-hidden rounded-3xl border p-6 transition-all duration-300",
        "backdrop-blur-xl",
        locked
          ? "cursor-not-allowed border-border/40 [--c:var(--muted-foreground)]"
          : "cursor-pointer border-white/60 [--c:var(--accent-purple)] hover:-translate-y-1 hover:shadow-[var(--shadow-card)]",
      )}
      style={{
        background: locked
          ? "linear-gradient(135deg, color-mix(in oklab, var(--muted) 70%, white) 0%, color-mix(in oklab, var(--card) 85%, transparent) 60%)"
          : "linear-gradient(135deg, color-mix(in oklab, var(--accent-purple-soft) 90%, white) 0%, color-mix(in oklab, var(--card) 80%, transparent) 60%)",
      }}
    >
      {/* glassy overlay */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 rounded-3xl",
          locked ? "bg-white/30" : "bg-white/40",
        )}
      />

      {/* top row: title + ring */}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 max-w-[75%]">
          <h3
            className={cn(
              "text-lg font-semibold tracking-tight",
              locked ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {title}
          </h3>
          <p
            className={cn(
              "mt-1 text-xs",
              locked ? "text-muted-foreground/80" : "text-foreground/70",
            )}
          >
            {description}
          </p>
        </div>
        <Ring pct={pct} label={`${filled}/${total}`} locked={locked} />
      </div>

      {/* decorative shapes bottom-right */}
      <DecorShapes locked={locked} decor={decor} />

      {/* bottom CTA / lock state */}
      <div className="relative mt-auto">
        {locked ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-white/50 px-4 py-2 text-xs font-medium text-muted-foreground shadow-sm">
            <Lock className="h-3.5 w-3.5" />
            {lockedHint ?? "Locked"}
          </div>
        ) : (
          <button
            type="button"
            aria-label={`Edit ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-medium text-[var(--accent-purple)] shadow-sm transition-transform duration-300 group-hover:translate-x-1"
          >
            Click here
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </Card>
  );
}

function DecorShapes({ locked, decor }: { locked: boolean; decor: SectionDecor }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -bottom-6 -right-4 h-40 w-44"
    >
      {decor === "triangles" && <TriangleDecor locked={locked} />}
      {decor === "squares" && <SquareDecor locked={locked} />}
      {decor === "hexagons" && <HexagonDecor locked={locked} />}
    </div>
  );
}

function mix(pct: number) {
  return `color-mix(in oklab, var(--c) ${pct}%, transparent)`;
}

function TriangleDecor({ locked }: { locked: boolean }) {
  const strong = locked ? 35 : 55;
  const mid = locked ? 25 : 50;
  const soft = locked ? 30 : 65;
  const accent = locked ? 25 : 70;
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 176 160"
      fill="none"
    >
      {/* large outlined triangle */}
      <polygon
        points="120,40 170,140 70,140"
        stroke={mix(strong)}
        strokeWidth="5"
        strokeLinejoin="round"
        transform="rotate(12 120 90)"
      />
      {/* smaller filled triangle */}
      <polygon points="95,75 145,140 50,140" fill={mix(mid)} />
      {/* small outlined accent triangle */}
      <polygon
        points="40,90 70,90 55,65"
        stroke={mix(soft)}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* short diagonal stroke */}
      <line
        x1="20"
        y1="120"
        x2="55"
        y2="105"
        stroke={mix(accent)}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SquareDecor({ locked }: { locked: boolean }) {
  const strong = locked ? 35 : 55;
  const mid = locked ? 25 : 50;
  const soft = locked ? 30 : 65;
  const accent = locked ? 25 : 70;
  // 3x3 grid of small squares
  const cells = [
    [0, 0, 0.55], [1, 0, 0.75], [2, 0, 0.45],
    [0, 1, 0.85], [1, 1, 0.6],  [2, 1, 0.7],
    [0, 2, 0.5],  [1, 2, 0.8],  [2, 2, 0.55],
  ] as const;
  const cell = 12;
  const gap = 4;
  const gridX = 78;
  const gridY = 78;
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 176 160"
      fill="none"
    >
      {cells.map(([cx, cy, op], i) => (
        <rect
          key={i}
          x={gridX + cx * (cell + gap)}
          y={gridY + cy * (cell + gap)}
          width={cell}
          height={cell}
          rx="2"
          fill={mix(Math.round(soft * op))}
        />
      ))}
      {/* large outlined diamond */}
      <rect
        x="92"
        y="52"
        width="58"
        height="58"
        stroke={mix(strong)}
        strokeWidth="5"
        strokeLinejoin="round"
        transform="rotate(45 121 81)"
      />
      {/* small outlined square offset upper-left */}
      <rect
        x="50"
        y="80"
        width="22"
        height="22"
        rx="2"
        stroke={mix(accent)}
        strokeWidth="3"
      />
      {/* tiny filled square */}
      <rect x="35" y="62" width="8" height="8" rx="1" fill={mix(mid)} />
    </svg>
  );
}

function HexagonDecor({ locked }: { locked: boolean }) {
  const strong = locked ? 35 : 55;
  const mid = locked ? 25 : 50;
  const soft = locked ? 30 : 65;
  const accent = locked ? 25 : 70;
  // hexagon point helper
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(" ");
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 176 160"
      fill="none"
    >
      {/* large outlined hexagon */}
      <polygon
        points={hex(125, 95, 42)}
        stroke={mix(strong)}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* smaller filled hexagon */}
      <polygon points={hex(90, 115, 28)} fill={mix(mid)} />
      {/* tiny filled hex dot */}
      <polygon points={hex(70, 70, 8)} fill={mix(soft)} />
      {/* angled trajectory line + chevron */}
      <path
        d="M30 130 L70 95"
        stroke={mix(accent)}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <polyline
        points="62,92 70,95 67,103"
        stroke={mix(accent)}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Ring({
  pct,
  label,
  locked,
}: {
  pct: number;
  label: string;
  locked: boolean;
}) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/60 backdrop-blur-sm">
      <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
        <circle cx="24" cy="24" r={r} className="fill-none stroke-border" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={r}
          className={cn(
            "fill-none transition-all duration-700",
            locked ? "stroke-muted-foreground/50" : "stroke-[var(--accent-purple)]",
          )}
          strokeWidth="4"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <span
        className={cn(
          "absolute text-[10px] font-semibold tabular-nums",
          locked ? "text-muted-foreground" : "text-[var(--accent-purple)]",
        )}
      >
        {label}
      </span>
    </div>
  );
}
