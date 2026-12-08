/**
 * Panel shown under a spoken answer in the report: the depth wheel plus a
 * detail card for the dimension the student has selected.
 */
import { useMemo, useState } from "react";
import { Mic, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { RubricResult } from "../rubric-grader";
import { buildDepthProfile } from "./depth-model";
import { DepthWheel } from "./depth-wheel";

export function AnswerDepthCard({
  rubric,
  className,
}: {
  rubric: RubricResult;
  className?: string;
}) {
  const profile = useMemo(() => buildDepthProfile(rubric), [rubric]);
  // Open on the weakest dimension — that is the one worth reading first.
  const weakest = useMemo(
    () =>
      profile.components.reduce((a, b) => (b.value < a.value ? b : a), profile.components[0]),
    [profile.components],
  );
  const [selectedId, setSelectedId] = useState(weakest.id);
  const selected =
    profile.components.find((c) => c.id === selectedId) ?? profile.components[0];

  return (
    <div className={cn("rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]", className)}>
      <div className="flex items-center gap-2">
        <Mic className="h-4 w-4 text-primary" />
        <span className="text-xs font-semibold text-foreground">Spoken answer depth</span>
        <span
          className={cn(
            "ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
            profile.band === "strong"
              ? "bg-emerald-500/15 text-emerald-700"
              : profile.band === "developing"
                ? "bg-amber-500/15 text-amber-700"
                : "bg-rose-500/15 text-rose-700",
          )}
        >
          {profile.band}
        </span>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] lg:items-center">
        <DepthWheel
          profile={profile}
          selectedId={selectedId}
          onSelect={(c) => setSelectedId(c.id)}
          className="mx-auto"
        />

        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground">{selected.label}</span>
            <span className="text-sm font-semibold tabular-nums text-primary">
              {Math.round(selected.value * 100)}%
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{selected.note}</p>
          <div className="rounded-lg border border-primary/25 bg-primary/5 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
              <Sparkles className="h-3 w-3" /> Do this next
            </div>
            <p className="mt-1 text-xs leading-relaxed text-foreground">{selected.advice}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {profile.components.map((c) => (
              <Button
                key={c.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedId(c.id)}
                className={cn(
                  "h-7 px-2 text-[10px]",
                  c.id === selectedId
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground",
                )}
              >
                {c.label} {Math.round(c.value * 100)}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
