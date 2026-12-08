import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Brain, ChevronDown, Mic, Sparkles, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUBJECTS } from "../mock-data";
import {
  findAssessment,
  getAssessmentQuestions,
  getAssessmentSummary,
  getTopicAssessmentEntry,
  type AssessmentSummary,
} from "./mock-data";

function bandColor(band: string) {
  switch (band) {
    case "Interview-Ready":
      return "text-emerald-600 bg-emerald-500/10";
    case "Proficient":
      return "text-primary bg-primary/10";
    case "Developing":
      return "text-amber-600 bg-amber-500/10";
    default:
      return "text-destructive bg-destructive/10";
  }
}

function heatColor(n: number) {
  if (n >= 70) return "bg-emerald-500";
  if (n >= 40) return "bg-amber-500";
  return "bg-destructive";
}

export function AssessmentSummaryView({
  subjectId,
  topicId,
  assessmentId,
  mode,
  variant = "full",
}: {
  subjectId: string;
  topicId?: string;
  assessmentId: string;
  mode: "assessments" | "practice";
  variant?: "full" | "simple";
}) {
  const assessment = findAssessment(subjectId, assessmentId);
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  const summary = getAssessmentSummary(assessmentId);
  const questions = getAssessmentQuestions(assessmentId);
  const backLabel = `Back to ${subject?.name ?? "subject"}`;
  const [expanded, setExpanded] = useState(true);
  const isSimple = variant === "simple";
  return (
    <div className="space-y-6">
      {mode === "assessments" && topicId ? (
        <Link
          to="/skill/improvements/assessments/$subjectId/topic/$topicId"
          params={{ subjectId, topicId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to topic
        </Link>
      ) : mode === "assessments" ? (
        <Link
          to="/skill/improvements/assessments/$subjectId"
          params={{ subjectId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      ) : topicId ? (
        <Link
          to="/skill/improvements/practice/$subjectId/topic/$topicId"
          params={{ subjectId, topicId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to topic
        </Link>
      ) : (
        <Link
          to="/skill/improvements/practice/$subjectId"
          params={{ subjectId }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      )}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
        <header
          className="relative overflow-hidden p-8 text-primary-foreground"
          style={{ background: "var(--gradient-primary)" }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 80% at 0% 0%, color-mix(in oklch, white 18%, transparent) 0%, transparent 55%)",
            }}
          />
          <svg
            aria-hidden
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -bottom-10 -right-10 h-56 w-56 text-primary-foreground"
          >
            <circle cx="140" cy="140" r="70" fill="currentColor" opacity="0.18" />
            <circle cx="170" cy="110" r="38" fill="currentColor" opacity="0.22" />
            <circle cx="100" cy="170" r="28" fill="currentColor" opacity="0.16" />
            <circle cx="140" cy="140" r="70" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="140" cy="140" r="48" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
            <circle cx="60" cy="120" r="6" fill="currentColor" opacity="0.4" />
            <circle cx="80" cy="150" r="3" fill="currentColor" opacity="0.5" />
          </svg>
          {(() => {
            const topicEntry = isSimple && topicId ? getTopicAssessmentEntry(subjectId, topicId) : null;
            const topicName = topicEntry?.topicName;
            const eyebrow = topicName
              ? `${assessment?.subject} · ${topicName} · Round ${assessment?.round}`
              : `${assessment?.subject} · Round ${assessment?.round}`;
            const description = topicName
              ? `Round ${assessment?.round} assessment focused on ${topicName}. Mix of recall, application, and analysis questions.`
              : assessment?.description;
            return (
              <div className="relative z-10">
                <div className="text-xs font-medium uppercase tracking-wider text-primary-foreground/75">
                  {eyebrow}
                </div>
                <h1 className="mt-1 text-2xl font-bold">Assessment Summary</h1>
                <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">{description}</p>
              </div>
            );
          })()}
        </header>

        {isSimple ? (
          <div className="p-5">
            <HeadlineScore icon={<Brain className="h-5 w-5" />} label="Knowledge" data={summary.knowledge} />
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-4 border-b border-border px-5 py-3 text-left transition-colors hover:bg-muted/40"
              aria-expanded={expanded}
            >
              <div className="text-xs text-muted-foreground">
                {expanded ? "Tap to collapse — full breakdown" : "Knowledge & Delivery overview · tap to expand"}
              </div>
              <ChevronDown
                className={cn(
                  "h-5 w-5 shrink-0 text-muted-foreground transition-transform",
                  expanded && "rotate-180",
                )}
              />
            </button>

            <div className="grid gap-4 p-5 lg:grid-cols-2">
              <HeadlineScore icon={<Brain className="h-5 w-5" />} label="Knowledge" data={summary.knowledge} />
              <HeadlineScore icon={<Mic className="h-5 w-5" />} label="Delivery" data={summary.delivery} />
            </div>

            {expanded && (
              <div className="space-y-4 border-t border-border p-5">
                <div className="grid gap-4 lg:grid-cols-5">
                  <div className="lg:col-span-3">
                    <SubSkillHeatmap items={summary.subSkillHeatmap} />
                  </div>
                  <div className="lg:col-span-2">
                    <Quadrant q={summary.quadrant} />
                  </div>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <DeliveryProfile profile={summary.deliveryProfile} />
                  <Consistency consistency={summary.consistency} />
                </div>
                <PriorityActions actions={summary.priorityActions} />
              </div>
            )}
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Question-by-question review</h2>
        <div className="space-y-2">
          {questions.map((q) => {
            const inner = (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-foreground">
                    Q{q.index + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{q.text}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <Pill>{q.subSkillTag}</Pill>
                      <Pill>{q.difficulty}</Pill>
                      <Pill>Bloom: {q.bloomLevel}</Pill>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-semibold",
                      q.coverage.hit / q.coverage.total >= 0.66
                        ? "text-emerald-600 bg-emerald-500/10"
                        : q.coverage.hit / q.coverage.total >= 0.33
                          ? "text-amber-600 bg-amber-500/10"
                          : "text-destructive bg-destructive/10",
                    )}
                  >
                    {q.coverage.hit}/{q.coverage.total}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
              </>
            );
            const className = cn(
              "group flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4",
              "transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
            );
            if (mode === "assessments" && topicId) {
              return (
                <Link
                  key={q.index}
                  to="/skill/improvements/assessments/$subjectId/topic/$topicId/$assessmentId/q/$qIndex"
                  params={{ subjectId, topicId, assessmentId, qIndex: String(q.index) }}
                  className={className}
                >
                  {inner}
                </Link>
              );
            }
            if (topicId) {
              return (
                <Link
                  key={q.index}
                  to="/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId/q/$qIndex"
                  params={{ subjectId, topicId, assessmentId, qIndex: String(q.index) }}
                  className={className}
                >
                  {inner}
                </Link>
              );
            }
            return (
              <Link
                key={q.index}
                to="/skill/improvements/practice/$subjectId/$assessmentId/q/$qIndex"
                params={{ subjectId, assessmentId, qIndex: String(q.index) }}
                className={className}
              >
                {inner}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-muted-foreground">
      {children}
    </span>
  );
}

function HeadlineScore({
  icon,
  label,
  data,
}: {
  icon: React.ReactNode;
  label: string;
  data: AssessmentSummary["knowledge"];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {icon}
          </span>
          {label}
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            bandColor(data.band),
          )}
        >
          {data.band}
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums text-foreground">{data.score}</span>
        <span className="text-sm text-muted-foreground">/ 100</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${data.score}%` }}
        />
      </div>
    </div>
  );
}

function SubSkillHeatmap({ items }: { items: AssessmentSummary["subSkillHeatmap"] }) {
  const sorted = [...items].sort((a, b) => a.scorePct - b.scorePct);
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-base font-semibold text-foreground">Sub-skill heatmap</div>
        <div className="text-[11px] text-muted-foreground">Weakest first</div>
      </div>
      <div className="mt-4 space-y-3">
        {sorted.map((s) => (
          <div key={s.topic}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-foreground">{s.topic}</span>
              <span className="font-semibold tabular-nums text-muted-foreground">{s.scorePct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-all", heatColor(s.scorePct))}
                style={{ width: `${s.scorePct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Quadrant({ q }: { q: AssessmentSummary["quadrant"] }) {
  const x = q.confidence;
  const y = q.competence;
  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card p-5">
      <div className="text-base font-semibold text-foreground">Confidence × Competence</div>
      <div className="relative mt-4 aspect-square w-full max-w-[260px] self-center rounded-lg border border-border bg-muted/30">
        <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
        <div className="absolute left-0 top-1/2 h-px w-full bg-border" />
        <div className="absolute left-1.5 top-1.5 text-[9px] font-medium uppercase text-muted-foreground">
          Hesitant strong
        </div>
        <div className="absolute right-1.5 top-1.5 text-[9px] font-medium uppercase text-muted-foreground">
          Interview-ready
        </div>
        <div className="absolute bottom-1.5 left-1.5 text-[9px] font-medium uppercase text-muted-foreground">
          Early stage
        </div>
        <div className="absolute bottom-1.5 right-1.5 text-[9px] font-medium uppercase text-muted-foreground">
          Overconfident
        </div>
        <div
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-4 ring-primary/20"
          style={{ left: `${x}%`, top: `${100 - y}%` }}
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{q.interpretation}</p>
    </div>
  );
}

function DeliveryProfile({ profile }: { profile: AssessmentSummary["deliveryProfile"] }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="text-base font-semibold text-foreground">Delivery profile</div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Tile label="Filler ratio" value={`${profile.fillerRatio}%`} />
        <Tile label="Speech rate" value={`${profile.wpm} wpm`} />
        <Tile label="Pause rate" value={`${profile.pauseRate}/min`} />
        <Tile label="Structure" value={`${profile.structureScore}/100`} />
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{profile.narrative}</p>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/50 p-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-base font-semibold tabular-nums text-foreground">{value}</div>
    </div>
  );
}

function Consistency({ consistency }: { consistency: AssessmentSummary["consistency"] }) {
  const max = Math.max(...consistency.perQuestion, 100);
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="text-base font-semibold text-foreground">Consistency</div>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
          <TrendingUp className="h-3 w-3" />
          {consistency.label}
        </span>
      </div>
      <div className="mt-4 flex h-24 items-end gap-1.5">
        {consistency.perQuestion.map((v, i) => (
          <div
            key={i}
            className="flex-1 rounded-t bg-primary/70 transition-all hover:bg-primary"
            style={{ height: `${(v / max) * 100}%` }}
            title={`Q${i + 1}: ${v}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
        <span>Q1</span>
        <span>
          Mean {consistency.mean} · σ {consistency.stdDev}
        </span>
        <span>Q10</span>
      </div>
    </div>
  );
}

function PriorityActions({ actions }: { actions: AssessmentSummary["priorityActions"] }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <div className="text-base font-semibold text-foreground">Top 3 priority actions</div>
          <div className="text-xs text-muted-foreground">The only things to act on this week</div>
        </div>
      </div>
      <ol className="mt-4 space-y-2">
        {actions.map((a, i) => (
          <li
            key={i}
            className="flex gap-3 rounded-lg border border-border/60 bg-background/50 p-3"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {i + 1}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">{a.title}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                    a.type === "knowledge"
                      ? "bg-primary/10 text-primary"
                      : "bg-amber-500/10 text-amber-600",
                  )}
                >
                  {a.type === "knowledge" ? "Knowledge" : "Delivery"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{a.rationale}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
