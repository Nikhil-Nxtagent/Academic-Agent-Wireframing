import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BentoOverview } from "@/components/profile/v2/bento-overview";
import { ReadinessRadar } from "@/components/readiness/readiness-radar";
import { CategoryKpis } from "@/components/readiness/category-kpis";
import { ImprovementPlan } from "@/components/readiness/improvement-plan";
import { InsightsNextActions } from "@/components/readiness/insights-next-actions";
import {
  ROLE_OPTIONS,
  getOverallScore,
  scoreColorClass,
  type RoleId,
} from "@/components/readiness/readiness-data";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/readiness/story/")({
  component: StoryHome,
});

function StoryHome() {
  return (
    <div className="space-y-12 pb-12">
      <ProfileSection />
      <SectionDivider label="My Readiness" />
      <ReadinessSection />
    </div>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-6xl px-8">
      <div className="flex items-center gap-4">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

function ProfileSection() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8 pb-0">
      <header className="px-1 sm:px-2">
        <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-[color:var(--primary)]/70">
          Your story · bento overview
        </div>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Your profile, at a glance.
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Tap any tile to open the guided chat and fill it in — your bento updates as you reply.
        </p>
      </header>

      <BentoOverview onOpen={() => navigate({ to: "/readiness/story/build" })} />
    </div>
  );
}

function ReadinessSection() {
  const [role, setRole] = useState<RoleId>("general");
  const overall = getOverallScore(role);
  const activeRole = ROLE_OPTIONS.find((r) => r.id === role) ?? ROLE_OPTIONS[0];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8 pt-0">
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
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Compare against
            </div>
            <div className="mt-1 text-sm text-muted-foreground">{activeRole.blurb}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Target role</span>
            <Select value={role} onValueChange={(v) => setRole(v as RoleId)}>
              <SelectTrigger className="h-9 w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <ReadinessRadar role={role} />
      </Card>

      <CategoryKpis role={role} />

      <InsightsNextActions />

      <ImprovementPlan />


      <p className="text-center text-xs text-muted-foreground">
        Locked categories count as 0 toward your overall weighted score. They unlock automatically when your college enables the underlying agent.
      </p>
    </div>
  );
}
