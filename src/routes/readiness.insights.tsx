import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { ReadinessRadar } from "@/components/readiness/readiness-radar";
import { CategoryKpis } from "@/components/readiness/category-kpis";
import { ImprovementPlan } from "@/components/readiness/improvement-plan";
import { InsightsNextActions } from "@/components/readiness/insights-next-actions";
import { getOverallScore, scoreColorClass } from "@/components/readiness/readiness-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/readiness/insights")({
  component: ReadinessPage,
});

function ReadinessPage() {
  const overall = getOverallScore();

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">My Readiness</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Your weighted readiness across six placement categories, blending signals from every active agent.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card/80 p-3 backdrop-blur-sm">
            <div className="flex flex-col">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Overall score
              </span>
              <span className={cn("text-2xl font-bold tabular-nums", scoreColorClass(overall.current))}>
                {overall.current}%
              </span>
            </div>
            <div className="h-10 w-px bg-border" />
            <div className="flex flex-col">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Target
              </span>
              <span className="text-2xl font-bold tabular-nums text-foreground">{overall.target}%</span>
            </div>
          </div>
        </div>
      </header>

      <Card className="p-6 sm:p-8">
        <ReadinessRadar />
      </Card>

      <CategoryKpis />

      <InsightsNextActions />

      <ImprovementPlan />

      <p className="text-center text-xs text-muted-foreground">
        Locked categories count as 0 toward your overall weighted score. They unlock automatically when your college enables the underlying agent.
      </p>
    </div>
  );
}
