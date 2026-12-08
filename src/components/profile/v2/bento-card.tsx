import { ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type BentoAccent = "purple" | "coral" | "yellow" | "green" | "indigo";

const accentVar: Record<BentoAccent, string> = {
  purple: "var(--accent-purple)",
  coral: "var(--accent-coral)",
  yellow: "var(--accent-yellow)",
  green: "var(--accent-green)",
  indigo: "var(--accent-indigo)",
};

const accentText: Record<BentoAccent, string> = {
  purple: "text-[var(--accent-purple)]",
  coral: "text-[var(--accent-coral)]",
  yellow: "text-[oklch(0.55_0.16_85)]",
  green: "text-[var(--accent-green)]",
  indigo: "text-[var(--accent-indigo)]",
};

const accentRing: Record<BentoAccent, string> = {
  purple: "stroke-[var(--accent-purple)]",
  coral: "stroke-[var(--accent-coral)]",
  yellow: "stroke-[oklch(0.65_0.16_85)]",
  green: "stroke-[var(--accent-green)]",
  indigo: "stroke-[var(--accent-indigo)]",
};

type Props = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  pct: number;
  accent: BentoAccent;
  tone?: "light" | "dark";
  className?: string;
  isEmpty?: boolean;
  onClick: () => void;
  children: React.ReactNode;
};

export function BentoCard({
  icon: Icon,
  title,
  subtitle,
  pct,
  accent,
  tone = "light",
  className,
  isEmpty,
  onClick,
  children,
}: Props) {
  const complete = pct >= 100;
  const isDark = tone === "dark";
  const v = accentVar[accent];
  const washVar = isDark ? v : "var(--accent-purple)";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative isolate flex flex-col overflow-hidden rounded-3xl p-5 text-left",
        "border",
        "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "hover:-translate-y-1",
        "animate-fade-in",
        isDark
          ? "border-white/[0.12] text-background ring-1 ring-inset ring-white/15"
          : "border-white/50 bg-white/55 text-foreground",
        isEmpty && "border-dashed",
        className,
      )}
      style={{
        background: isDark
          ? "color-mix(in oklch, var(--primary) 55%, white)"
          : undefined,
        boxShadow: isDark
          ? `inset 0 1px 0 rgba(255,255,255,0.22), 0 1px 2px rgba(0,0,0,0.04), 0 22px 50px -24px color-mix(in oklch, var(--accent-purple) 35%, transparent)`
          : `inset 0 1px 0 rgba(255,255,255,0.85), 0 1px 2px rgba(0,0,0,0.04), 0 22px 50px -22px color-mix(in oklch, var(--accent-purple) 32%, transparent)`,
      }}
    >
      {/* backdrop blur layer (Safari clips backdrop-filter only when on a child with matching radius) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] backdrop-blur-xl backdrop-saturate-150"
      />
      {/* accent wash (radial) */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-3xl"
        style={{
          background: `radial-gradient(circle, color-mix(in oklch, ${washVar} ${isDark ? 38 : 28}%, transparent), transparent 70%)`,
        }}
      />
      {/* secondary accent wash for depth */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full blur-3xl opacity-60"
        style={{
          background: `radial-gradient(circle, color-mix(in oklch, ${washVar} ${isDark ? 22 : 18}%, transparent), transparent 70%)`,
        }}
      />

      {/* glossy top sheen */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-1/2",
          isDark
            ? "bg-gradient-to-b from-white/[0.18] via-white/[0.06] to-transparent"
            : "bg-gradient-to-b from-white/75 via-white/25 to-transparent",
        )}
      />

      {/* specular top edge highlight */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-6 top-0 h-px",
          isDark
            ? "bg-gradient-to-r from-transparent via-white/40 to-transparent"
            : "bg-gradient-to-r from-transparent via-white to-transparent",
        )}
      />

      {/* hover shimmer */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-all duration-1000 group-hover:translate-x-full group-hover:opacity-100"
      />

      {/* header */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "grid h-9 w-9 place-items-center rounded-xl backdrop-blur-md",
              isDark
                ? "bg-white/10 text-background ring-1 ring-inset ring-white/20"
                : cn("bg-white/80 ring-1 ring-inset ring-white/90 shadow-sm", accentText[accent]),
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div
              className={cn(
                "text-xs font-medium uppercase tracking-wider",
                isDark ? "text-background/60" : "text-foreground/55",
              )}
            >
              {subtitle}
            </div>
            <div
              className={cn(
                "text-base font-semibold tracking-tight",
                isDark ? "text-background" : "text-foreground",
              )}
            >
              {title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {complete && (
            <span
              className={cn(
                "inline-flex animate-fade-in items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium backdrop-blur-md",
                isDark
                  ? "bg-white/15 text-background ring-1 ring-inset ring-white/20"
                  : "bg-[var(--accent-green-soft)]/80 text-[var(--accent-green)] ring-1 ring-inset ring-white/60",
              )}
            >
              <Check className="h-3 w-3" /> Complete
            </span>
          )}
          <Ring pct={pct} ringClass={accentRing[accent]} dark={isDark} />
        </div>
      </div>

      {/* body */}
      <div className="relative z-10 mt-4 flex-1">{children}</div>

      {/* footer cta */}
      <div
        className={cn(
          "relative z-10 mt-4 flex items-center justify-between text-xs font-medium",
          isDark ? "text-background/70" : "text-foreground/60",
        )}
      >
        <span
          className={cn(
            "transition-colors",
            isDark ? "group-hover:text-background" : "group-hover:text-foreground",
          )}
        >
          {isEmpty ? "Add details" : "Edit section"}
        </span>
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center rounded-full backdrop-blur-md",
            "transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
            isDark
              ? "bg-white/15 text-background ring-1 ring-inset ring-white/20"
              : cn("bg-white/80 ring-1 ring-inset ring-white/90", accentText[accent]),
          )}
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}

function Ring({ pct, ringClass, dark }: { pct: number; ringClass: string; dark?: boolean }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative grid h-9 w-9 place-items-center">
      <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
        <circle
          cx="18"
          cy="18"
          r={r}
          className={cn("fill-none", dark ? "stroke-white/20" : "stroke-foreground/15")}
          strokeWidth="3"
        />
        <circle
          cx="18"
          cy="18"
          r={r}
          className={cn("fill-none transition-all duration-700", ringClass)}
          strokeWidth="3"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <span
        className={cn(
          "absolute text-[9px] font-bold tabular-nums",
          dark ? "text-background" : "text-foreground",
        )}
      >
        {pct}
      </span>
    </div>
  );
}
