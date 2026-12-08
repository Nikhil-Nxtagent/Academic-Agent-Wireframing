import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Lightbulb,
  ChevronDown,
  ScanSearch,
  Sparkles,
  CheckCircle2,
  Video,
  User as UserIcon,
  Code2,
  ArrowRight,
  Check,
  CalendarClock,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { currentUser } from "@/lib/user";
import { BaselineProgress } from "@/components/readiness/baseline-progress";
import {
  getActiveBaseline,
  formatDateShort,
} from "@/components/readiness/baseline-data";

export const Route = createFileRoute("/readiness/baseline")({
  head: () => ({
    meta: [
      { title: "My Baseline — Readiness" },
      {
        name: "description",
        content:
          "Discover your strengths and identify knowledge gaps with video-based baseline assessments.",
      },
    ],
  }),
  component: BaselinePage,
});

const ABOUT_BLOCKS = [
  {
    icon: ScanSearch,
    title: "What's This All About?",
    items: [
      "Spot your current strengths",
      "Identify knowledge gaps",
      "Start your learning journey",
    ],
  },
  {
    icon: Sparkles,
    title: "Why It's Helpful",
    items: [
      "Personalized recommendations",
      "Clear picture of where you stand",
      "Smart, focused goal planning",
    ],
  },
  {
    icon: CheckCircle2,
    title: "What Does It Look At?",
    items: [
      "Concepts you already know",
      "How you apply knowledge",
      "Problem-solving approach",
    ],
  },
];

const ASSESSMENTS = [
  {
    id: "personality",
    title: "Personality",
    category: "Professional",
    icon: UserIcon,
    description:
      "Get to know yourself better by uncovering your core traits, decision-making style, and interpersonal strengths.",
    completed: true,
  },
  {
    id: "technical",
    title: "Technical",
    category: "Technical",
    icon: Code2,
    description:
      "Evaluate your technical skills and knowledge to identify areas for growth and improvement in your career path.",
    completed: false,
  },
];

const SCORES = {
  overall: 55,
  technical: 55,
  professional: 55,
};

function BaselinePage() {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-8">
      {/* Welcome banner */}
      <header className="flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
          <span aria-hidden>👋</span>
          Welcome, {currentUser.name}!
        </span>
        <h1 className="mt-4 bg-gradient-to-br from-primary to-primary/70 bg-clip-text text-4xl font-bold text-transparent">
          My Baseline
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Discover your strengths, identify knowledge gaps, and get personalized
          recommendations through video-based assessments.
        </p>
      </header>

      {/* What is this about */}
      <Card className="overflow-hidden">
        <Collapsible open={aboutOpen} onOpenChange={setAboutOpen}>
          <CollapsibleTrigger className="flex w-full items-center justify-between p-5 text-left">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Lightbulb className="h-4 w-4" />
              </div>
              <span className="text-base font-semibold text-foreground">
                What is this about?
              </span>
            </div>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform",
                aboutOpen && "rotate-180",
              )}
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-4 px-5 pb-5">
            <div className="grid gap-4 md:grid-cols-3">
              {ABOUT_BLOCKS.map((b) => (
                <div
                  key={b.title}
                  className="rounded-xl border border-border bg-muted/30 p-4"
                >
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <b.icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">
                      {b.title}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {b.items.map((it) => (
                      <li
                        key={it}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Video className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  What to Expect
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  This is a video-based assessment. Just imagine you're chatting
                  with a friend. Be yourself, stay relaxed, and there's no need
                  to stress. There are no right or wrong answers. Just be
                  yourself!
                </p>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Active baseline strip + sub-tabs */}
      <ActiveBaselineStrip />

      <Tabs defaultValue="current" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="current">Current</TabsTrigger>
          <TabsTrigger value="progress">Progress</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="mt-6 space-y-6">
          {/* Your Assessments */}
          <Card className="p-6">
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Your Assessments
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Complete these assessments to unlock your personalized insights
              </p>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {ASSESSMENTS.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground">
                      <a.icon className="h-5 w-5" />
                    </div>
                    <Badge variant="secondary">{a.category}</Badge>
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-foreground">
                      {a.title}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {a.description}
                    </p>
                  </div>
                  {a.completed ? (
                    <Button
                      disabled
                      className="mt-auto bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
                    >
                      <Check className="h-4 w-4" />
                      Completed
                    </Button>
                  ) : (
                    <Button variant="outline" className="mt-auto">
                      View Report
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Your Results */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-foreground">
              Your Results
            </h2>
            <Tabs defaultValue="overall" className="mt-5">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overall">
                  Overall Industry Readiness
                </TabsTrigger>
                <TabsTrigger value="professional">
                  Professional Readiness
                </TabsTrigger>
                <TabsTrigger value="technical">Technical Readiness</TabsTrigger>
              </TabsList>

              <TabsContent value="overall" className="mt-6 space-y-6">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      Overall Score
                    </span>
                    <span className="text-2xl font-bold text-primary tabular-nums">
                      {SCORES.overall}
                      <span className="text-sm font-medium text-muted-foreground">
                        /100
                      </span>
                    </span>
                  </div>
                  <Progress value={SCORES.overall} className="mt-2 h-2" />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <ScoreRing
                    label="Technical Readiness"
                    value={SCORES.technical}
                  />
                  <ScoreRing
                    label="Professional Readiness"
                    value={SCORES.professional}
                  />
                </div>
              </TabsContent>

              <TabsContent value="professional" className="mt-6">
                <ScoreRing
                  label="Professional Readiness"
                  value={SCORES.professional}
                />
              </TabsContent>
              <TabsContent value="technical" className="mt-6">
                <ScoreRing
                  label="Technical Readiness"
                  value={SCORES.technical}
                />
              </TabsContent>
            </Tabs>
          </Card>
        </TabsContent>

        <TabsContent value="progress" className="mt-6">
          <BaselineProgress />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ActiveBaselineStrip() {
  const active = getActiveBaseline();
  const isInProgress = active.status === "in_progress";
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <CalendarClock className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">
              {active.label}
            </span>
            <Badge variant="secondary" className="text-[10px]">
              {isInProgress ? "In progress" : "Upcoming"}
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground">
            Started {formatDateShort(active.startDate)} · Due{" "}
            {formatDateShort(active.dueDate)}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreRing({ label, value }: { label: string; value: number }) {
  const status =
    value >= 75
      ? { text: "Strong", cls: "text-emerald-600 dark:text-emerald-400" }
      : value >= 50
        ? { text: "Needs Improvement", cls: "text-amber-600 dark:text-amber-400" }
        : { text: "Critical", cls: "text-destructive" };

  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Code2 className="h-4 w-4 text-muted-foreground" />
        {label}
      </div>
      <div className="mt-4 flex flex-col items-center">
        <div className="relative h-32 w-32">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={r}
              className="fill-none stroke-muted"
              strokeWidth="8"
            />
            <circle
              cx="50"
              cy="50"
              r={r}
              className="fill-none stroke-primary transition-all"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {value}
            </span>
            <span className="text-xs text-muted-foreground">/100</span>
          </div>
        </div>
        <span className={cn("mt-3 text-sm font-medium", status.cls)}>
          {status.text}
        </span>
      </div>
    </div>
  );
}
