import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getSubjectRollups,
  getSubjectPracticeRollups,
  type SubjectRollup,
  type SubjectPracticeRollup,
} from "./mock-data";

function band(n: number) {
  if (n >= 70) return { label: "Strong", cls: "text-emerald-600 bg-emerald-500/10" };
  if (n >= 45) return { label: "Developing", cls: "text-amber-600 bg-amber-500/10" };
  if (n > 0) return { label: "Needs work", cls: "text-destructive bg-destructive/10" };
  return { label: "No data", cls: "text-muted-foreground bg-muted" };
}

export function SubjectGrid({ mode }: { mode: "assessments" | "practice" }) {
  if (mode === "practice") {
    const rollups = getSubjectPracticeRollups();
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rollups.map((r) => (
          <PracticeSubjectCard key={r.subjectId} rollup={r} />
        ))}
      </div>
    );
  }

  const rollups = getSubjectRollups();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rollups.map((r) => (
        <AssessmentSubjectCard key={r.subjectId} rollup={r} />
      ))}
    </div>
  );
}

const cardClass = cn(
  "group flex flex-col gap-4 rounded-xl border border-border bg-card p-5",
  "transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
);

function AssessmentSubjectCard({ rollup }: { rollup: SubjectRollup }) {
  const k = band(rollup.avgKnowledge);
  const d = band(rollup.avgDelivery);
  return (
    <Link
      to="/skill/improvements/assessments/$subjectId"
      params={{ subjectId: rollup.subjectId }}
      className={cardClass}
    >
      <CardHeader name={rollup.name} subtitle={`${rollup.assessmentsCompleted}/${rollup.totalAssessments} attempted`} />
      <span className="line-clamp-2 block text-xs text-muted-foreground">{rollup.description}</span>
      <div className="grid grid-cols-2 gap-2 pt-2">
        <Stat label="Knowledge" value={rollup.avgKnowledge} band={k} />
        <Stat label="Delivery" value={rollup.avgDelivery} band={d} />
      </div>
      <div className="text-[11px] text-muted-foreground">Last attempt: {rollup.lastAttempt}</div>
    </Link>
  );
}

function PracticeSubjectCard({ rollup }: { rollup: SubjectPracticeRollup }) {
  const avgBand = band(rollup.avgScore);
  const pct =
    rollup.totalTopics > 0
      ? Math.round((rollup.attemptedTopics / rollup.totalTopics) * 100)
      : 0;
  return (
    <Link
      to="/skill/improvements/practice/$subjectId"
      params={{ subjectId: rollup.subjectId }}
      className={cardClass}
    >
      <CardHeader
        name={rollup.name}
        subtitle={`${rollup.completedChapters}/${rollup.totalChapters} chapters · ${rollup.attemptedTopics}/${rollup.totalTopics} topics`}
      />
      <span className="line-clamp-2 block text-xs text-muted-foreground">{rollup.description}</span>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Stat label="Avg score" value={rollup.avgScore} band={avgBand} />
        <div className="rounded-lg border border-border/60 bg-background/50 p-2.5">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Coverage
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-lg font-bold tabular-nums text-foreground">{pct}%</span>
            <span className="text-[10px] text-muted-foreground">
              {rollup.attemptedTopics}/{rollup.totalTopics}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {rollup.strongCount} strong
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-destructive" />
          {rollup.weakCount} weak
        </span>
      </div>
    </Link>
  );
}

function CardHeader({ name, subtitle }: { name: string; subtitle: string }) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <div className="text-base font-semibold text-foreground">{name}</div>
          <div className="text-xs text-muted-foreground">{subtitle}</div>
        </div>
      </div>
      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </div>
  );
}

function Stat({
  label,
  value,
  band,
}: {
  label: string;
  value: number;
  band: { label: string; cls: string };
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/50 p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="text-lg font-bold tabular-nums text-foreground">{value || "—"}</span>
        <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-medium", band.cls)}>
          {band.label}
        </span>
      </div>
    </div>
  );
}
