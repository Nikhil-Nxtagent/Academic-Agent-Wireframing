import { cn } from "@/lib/utils";

export function scoreBand(n: number) {
  if (n >= 70) return { label: "Strong", cls: "text-emerald-700 bg-emerald-500/10" };
  if (n >= 45) return { label: "Developing", cls: "text-amber-700 bg-amber-500/10" };
  if (n > 0) return { label: "Needs work", cls: "text-destructive bg-destructive/10" };
  return { label: "Not attempted", cls: "text-muted-foreground bg-muted" };
}

export function bandClass(score: number) {
  if (score <= 0) return "bg-muted hover:bg-muted/80";
  if (score < 45) return "bg-destructive/70 hover:bg-destructive";
  if (score < 70) return "bg-amber-500/80 hover:bg-amber-500";
  return "bg-emerald-500/80 hover:bg-emerald-500";
}

export function bandLabel(score: number) {
  if (score <= 0) return "Not attempted";
  if (score < 45) return "Needs work";
  if (score < 70) return "Developing";
  return "Strong";
}

export function ScoreChip({ score }: { score: number }) {
  const b = scoreBand(score);
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
        b.cls,
      )}
    >
      {score > 0 ? `${score}%` : b.label}
    </span>
  );
}
