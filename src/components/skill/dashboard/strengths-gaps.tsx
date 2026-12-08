import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS } from "../mock-data";

type Row = {
  id: string;
  topic: string;
  subject: string;
  score: number;
};

function topAndBottom() {
  const all: Row[] = SUBJECTS.flatMap((s) =>
    s.chapters.flatMap((c) =>
      c.topics
        .filter((t) => t.score > 0)
        .map((t) => ({ id: t.id, topic: t.name, subject: s.name, score: t.score })),
    ),
  );
  const sorted = [...all].sort((a, b) => b.score - a.score);
  return { strengths: sorted.slice(0, 3), gaps: sorted.slice(-3).reverse() };
}

export function StrengthsGaps() {
  const { strengths, gaps } = topAndBottom();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title="Top Strengths"
        accent="text-emerald-600"
        icon={<ArrowUpRight className="h-4 w-4" />}
        rows={strengths}
        good
      />
      <Panel
        title="Top Gaps"
        accent="text-destructive"
        icon={<ArrowDownRight className="h-4 w-4" />}
        rows={gaps}
      />
    </div>
  );
}

function Panel({
  title,
  accent,
  icon,
  rows,
  good = false,
}: {
  title: string;
  accent: string;
  icon: React.ReactNode;
  rows: Row[];
  good?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className={cn("flex items-center gap-1.5 text-sm font-semibold", accent)}>
        {icon}
        {title}
      </div>
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li
            key={r.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-foreground">{r.topic}</div>
              <div className="text-[11px] text-muted-foreground">{r.subject}</div>
            </div>
            <div
              className={cn(
                "tabular-nums text-sm font-semibold",
                good ? "text-emerald-600" : "text-destructive",
              )}
            >
              {r.score}%
            </div>
            <Link
              to="/skill/practice"
              className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary"
            >
              Practice
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
