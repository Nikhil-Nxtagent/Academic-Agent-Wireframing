import { Sparkles, ArrowRight, Calendar } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ImprovementPlan() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-foreground via-foreground to-foreground/90 p-6 text-background">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/30 blur-3xl"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-background/10 ring-1 ring-background/20">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold">AI Improvement Plan</h3>
            <p className="mt-0.5 text-xs text-background/70">
              Personalised week-by-week roadmap based on identified gaps.
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-background/60">
              <Calendar className="h-3 w-3" />
              Updated weekly
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          className="self-start sm:self-auto"
          onClick={() => toast.success("Generating your personalised improvement plan…")}
        >
          Generate my plan
          <ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
