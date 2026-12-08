import { cn } from "@/lib/utils";

type Props = {
  value: number; // 0..100
  label?: string; // band label e.g. "Good"
  size?: number;
};

export function ScoreGauge({ value, label, size = 140 }: Props) {
  const v = Math.max(0, Math.min(100, value));
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - v / 100);

  const color = v >= 60 ? "text-emerald-500" : v >= 40 ? "text-amber-500" : "text-destructive";

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className={cn(color, "transition-all")}
          stroke="currentColor"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tabular-nums text-foreground">{v}</span>
        <span className="text-[10px] text-muted-foreground">/100</span>
        {label && <span className={cn("mt-0.5 text-xs font-medium", color)}>{label}</span>}
      </div>
    </div>
  );
}
