import { cn } from "@/lib/utils";

export type Grade = "A" | "B" | "C" | "D" | "E";

export function scoreToGrade(score: number): Grade {
  if (score >= 80) return "A";
  if (score >= 60) return "B";
  if (score >= 40) return "C";
  if (score >= 20) return "D";
  return "E";
}

export function GradePill({
  grade,
  size = "md",
}: {
  grade: Grade | null;
  size?: "sm" | "md";
}) {
  if (!grade) return <span className="text-muted-foreground">—</span>;
  const dim = size === "sm" ? "h-7 w-7 text-sm" : "h-9 w-9 text-lg";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md font-bold",
        dim,
        grade === "A" && "bg-accent-green-soft text-accent-green",
        grade === "B" && "bg-accent-indigo-soft text-accent-indigo",
        grade === "C" && "bg-accent-yellow-soft text-accent-yellow",
        grade === "D" && "bg-accent-rose-soft text-accent-rose",
        grade === "E" && "bg-accent-coral-soft text-accent-coral",
      )}
    >
      {grade}
    </span>
  );
}
