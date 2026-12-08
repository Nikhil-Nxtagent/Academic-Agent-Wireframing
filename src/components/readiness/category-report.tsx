import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CATEGORIES,
  mockReadiness,
  isLocked,
  getStatus,
  STATUS_LABEL,
  statusClasses,
  scoreColorClass,
  AGENT_LABEL,
  type Topic,
  type Category,
} from "./readiness-data";

export function CategoryDetailBody({ categoryId }: { categoryId: Category["id"] }) {
  const category = CATEGORIES.find((c) => c.id === categoryId)!;
  const locked = isLocked(category);
  const s = mockReadiness[category.id];

  if (locked) {
    return (
      <div className="p-1">
        <div className="flex items-start gap-3 rounded-md border border-dashed border-border bg-muted/30 p-4">
          <Lock className="mt-0.5 h-4 w-4 text-muted-foreground" />
          <div>
            <div className="text-sm font-medium text-foreground">Not enabled at your college</div>
            <p className="text-xs text-muted-foreground">
              Powered by {category.agents.map((a) => AGENT_LABEL[a]).join(" or ")}. Counts as 0 in your overall score until enabled.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="px-4 pt-3 pb-2 text-xs text-muted-foreground">{category.description}</div>
      <div className="hidden grid-cols-[1.5fr_1.6fr_60px_110px_120px] gap-3 border-b border-border px-4 py-2 text-[11px] uppercase tracking-wide text-muted-foreground md:grid">
        <div>Topic</div>
        <div>Score</div>
        <div className="text-right">%</div>
        <div>Status</div>
        <div>Measured by</div>
      </div>
      <div className="divide-y divide-border">
        {s.topics.map((t) => (
          <TopicRow key={t.name} topic={t} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3">
        <span className="text-xs text-muted-foreground">Updated {s.lastUpdated}</span>
        <Button asChild size="sm" variant="outline">
          <Link to={category.primaryRoute}>
            Open {AGENT_LABEL[category.agents[0]]}
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function TopicRow({ topic }: { topic: Topic }) {
  const [open, setOpen] = useState(false);
  const status = getStatus(topic.score);
  const hasSubs = !!topic.subtopics?.length;

  return (
    <div className="px-4 py-3">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.5fr_1.6fr_60px_110px_120px] md:items-center md:gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground">{topic.name}</div>
          <div className="text-xs text-muted-foreground">{topic.tags}</div>
          {hasSubs && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
            >
              {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              {open ? "Hide details" : "See sub-topics"}
            </button>
          )}
        </div>
        <ScoreBar current={topic.score} target={topic.target} />
        <div className={cn("text-sm font-semibold tabular-nums md:text-right", scoreColorClass(topic.score))}>
          {topic.score}%
        </div>
        <div>
          <span className={cn("inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium", statusClasses(status))}>
            {STATUS_LABEL[status]}
          </span>
        </div>
        <div className="text-xs text-muted-foreground">{topic.measuredBy}</div>
      </div>

      {hasSubs && open && (
        <div className="mt-3 space-y-2 rounded-md border border-border/60 bg-muted/30 p-3">
          {topic.subtopics!.map((st) => (
            <div key={st.name} className="grid grid-cols-[1fr_1.4fr_50px] items-center gap-3">
              <div className="text-xs text-foreground">{st.name}</div>
              <ScoreBar current={st.score} target={topic.target} compact />
              <div className={cn("text-right text-xs tabular-nums", scoreColorClass(st.score))}>
                {st.score}%
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreBar({ current, target, compact }: { current: number; target: number; compact?: boolean }) {
  const status = getStatus(current);
  const fill =
    status === "on-track"
      ? "bg-emerald-500"
      : status === "needs-work"
        ? "bg-amber-500"
        : status === "critical-gap"
          ? "bg-orange-500"
          : "bg-destructive";
  return (
    <div className={cn("relative w-full rounded-full bg-muted", compact ? "h-1" : "h-1.5")}>
      <div
        className={cn("absolute left-0 top-0 h-full rounded-full transition-all", fill)}
        style={{ width: `${current}%` }}
      />
      {target > 0 && (
        <div
          className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full bg-foreground/50"
          style={{ left: `calc(${target}% - 1px)` }}
          title={`Target ${target}`}
        />
      )}
    </div>
  );
}
