import {
  AudioWaveform,
  Gauge,
  Layers,
  MessageSquareDashed,
  Mic,
  ShieldCheck,
  Smile,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { CommSignal } from "./communication-data";

/* Communication deck — a looping coverflow carousel. The selected signal is
   always centred with a vibrant band gradient; neighbours fan out on both
   sides. Presentation only. */

export const SIGNAL_ICONS: Record<string, LucideIcon> = {
  "speech-rate": Gauge,
  pauses: AudioWaveform,
  "filler-words": MessageSquareDashed,
  pitch: Waves,
  tone: Smile,
  pronunciation: Mic,
  confidence: ShieldCheck,
  language: Layers,
};

export function signalBand(score: number) {
  if (score >= 70) return { label: "Strong", color: "var(--chart-4)" };
  if (score >= 45) return { label: "Developing", color: "var(--chart-3)" };
  if (score > 0) return { label: "Needs work", color: "var(--destructive)" };
  return { label: "Not attempted", color: "var(--muted-foreground)" };
}

const CARD_W = 168; // px

/** Shortest signed distance on a ring of length n. */
function wrapOffset(i: number, active: number, n: number) {
  let d = i - active;
  const half = n / 2;
  if (d > half) d -= n;
  if (d < -half) d += n;
  return d;
}

function slotStyle(offset: number, spacing: number) {
  const abs = Math.abs(offset);
  if (offset === 0) {
    return {
      transform:
        "translate(-50%, 0) perspective(1200px) rotateY(0deg) translateZ(24px) scale(1.05)",
      opacity: 1,
      zIndex: 30,
    };
  }
  const dir = offset < 0 ? 1 : -1;
  const mag = Math.min(abs, 4);
  const x = offset * spacing;
  const angle = dir * (18 + mag * 2);
  const scale = 1 - Math.min(mag * 0.06, 0.2);
  const lift = Math.min(mag * 5, 18);
  const opacity = abs > 3 ? 0 : abs === 3 ? 0.28 : 1 - abs * 0.16;
  return {
    transform: `translate(calc(-50% + ${x}px), ${lift}px) perspective(1200px) rotateY(${angle}deg) scale(${scale})`,
    opacity,
    zIndex: 20 - mag,
  };
}

export function CommDeck({
  signals,
  value,
  onChange,
}: {
  signals: CommSignal[];
  value: string;
  onChange: (key: string) => void;
}) {
  const n = Math.max(signals.length, 1);
  const activeIdx = Math.max(
    signals.findIndex((s) => s.key === value),
    0,
  );

  const step = (delta: number) => {
    const next = (activeIdx + delta + n) % n;
    onChange(signals[next]!.key);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      step(-1);
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Communication signals"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="relative h-[17.5rem] overflow-x-hidden overflow-y-visible outline-none focus:outline-none [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
      style={{ perspective: "1400px" }}
    >
      {signals.map((tile, i) => {
        const Icon = SIGNAL_ICONS[tile.key] ?? Gauge;
        const band = signalBand(tile.score);
        const offset = wrapOffset(i, activeIdx, n);
        const active = offset === 0;
        const slot = slotStyle(offset, 132);

        return (
          <button
            key={tile.key}
            role="tab"
            aria-selected={active}
            aria-label={`${tile.label}, ${tile.score} out of 100`}
            type="button"
            onClick={() => onChange(tile.key)}
            className="absolute left-1/2 top-8 flex flex-col rounded-2xl border p-3.5 text-left transition-all duration-500 ease-out focus:outline-none focus-visible:outline-none"
            style={{
              width: CARD_W,
              minHeight: active ? "13.75rem" : "12.5rem",
              transformStyle: "preserve-3d",
              transformOrigin: "bottom center",
              pointerEvents: Math.abs(offset) > 3 ? "none" : "auto",
              transform: slot.transform,
              opacity: slot.opacity,
              zIndex: slot.zIndex,
              borderColor: active
                ? `color-mix(in oklab, ${band.color} 70%, transparent)`
                : "color-mix(in oklab, var(--border) 80%, transparent)",
              background: active
                ? `linear-gradient(160deg, color-mix(in oklab, ${band.color} 92%, white), color-mix(in oklab, ${band.color} 75%, black))`
                : `linear-gradient(160deg, color-mix(in oklab, ${band.color} 8%, var(--card)), var(--card))`,
              boxShadow: active
                ? `0 24px 46px -18px color-mix(in oklab, ${band.color} 62%, transparent)`
                : "0 8px 20px -18px color-mix(in oklab, var(--foreground) 40%, transparent)",
            }}
          >
            <span
              className="text-[10px] font-bold tracking-[0.16em]"
              style={{
                color: active ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)",
              }}
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <span
              className="mt-2 flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-500"
              style={{
                background: active
                  ? "rgba(255,255,255,0.22)"
                  : `color-mix(in oklab, ${band.color} 14%, var(--card))`,
                color: active ? "white" : band.color,
              }}
            >
              <Icon className="h-4.5 w-4.5" strokeWidth={2} />
            </span>
            <span
              className="mt-2.5 text-sm font-semibold leading-tight"
              style={{ color: active ? "white" : "var(--foreground)" }}
            >
              {tile.label}
            </span>
            <span className="mt-1 flex items-baseline gap-1">
              <span
                className="text-2xl font-bold leading-none tabular-nums"
                style={{ color: active ? "white" : band.color }}
              >
                {tile.score}
              </span>
              <span
                className="text-[10px] font-semibold"
                style={{
                  color: active ? "rgba(255,255,255,0.8)" : "var(--muted-foreground)",
                }}
              >
                /100
              </span>
            </span>
            <span
              className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: active ? "rgba(255,255,255,0.9)" : band.color }}
            >
              {band.label}
            </span>
            <span
              className="mt-2 line-clamp-3 text-[11px] leading-snug"
              style={{
                color: active ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)",
              }}
            >
              {tile.blurb}
            </span>
            <span
              className="mt-auto block h-1.5 w-full overflow-hidden rounded-full"
              style={{
                background: active
                  ? "rgba(255,255,255,0.28)"
                  : `color-mix(in oklab, ${band.color} 16%, transparent)`,
              }}
            >
              <span
                className="block h-1.5 rounded-full transition-[width] duration-500"
                style={{
                  width: `${tile.score}%`,
                  background: active ? "white" : band.color,
                }}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
