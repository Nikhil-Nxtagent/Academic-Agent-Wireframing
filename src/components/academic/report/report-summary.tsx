import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  Mic,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getAcademicAttemptMeta,
  getAcademicReportQuestions,
  getAcademicReportSummary,
  type AcademicAssessmentSummary,
  type AssessmentSummary,
  type AttemptMode,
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

function metricTone(v: number) {
  if (v >= 75) return { text: "text-emerald-600", bar: "bg-emerald-500" };
  if (v >= 50) return { text: "text-amber-600", bar: "bg-amber-500" };
  return { text: "text-destructive", bar: "bg-destructive" };
}

export function AcademicReportSummary({
  subjectId,
  attemptId,
  mode,
}: {
  subjectId: string;
  attemptId: string;
  mode: AttemptMode;
}) {
  const meta = getAcademicAttemptMeta(subjectId, attemptId, mode);
  const summary = getAcademicReportSummary(subjectId, attemptId);
  const questions = getAcademicReportQuestions(subjectId, attemptId);
  const [expandedQ, setExpandedQ] = useState<number | null>(null);

  if (!meta) {
    return (
      <div className="text-sm text-muted-foreground">Attempt not found.</div>
    );
  }

  const backTo =
    mode === "practice"
      ? "/academic/dashboard/$subjectId/practice"
      : "/academic/dashboard/$subjectId/assessments";
  const backLabel = mode === "practice" ? "Back to Practice" : "Back to Assessments";

  return (
    <div className="space-y-5">
      <Link
        to={backTo}
        params={{ subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>

      {/* Compact assessment strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-3.5 shadow-[var(--shadow-card)]">
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {meta.eyebrow}
          </div>
          <h1 className="mt-0.5 truncate text-lg font-semibold text-foreground">
            {meta.title}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <ScorePill icon={<Brain className="h-3.5 w-3.5" />} label="Knowledge" data={summary.knowledge} />
          <ScorePill icon={<Mic className="h-3.5 w-3.5" />} label="Delivery" data={summary.delivery} />
        </div>
      </div>

      {/* Bento summary */}
      <div className="grid auto-rows-min gap-3 lg:grid-cols-6">
        <div className="lg:col-span-3">
          <HeadlineScore icon={<Brain className="h-4 w-4" />} label="Knowledge" data={summary.knowledge} />
        </div>
        <div className="lg:col-span-3">
          <HeadlineScore icon={<Mic className="h-4 w-4" />} label="Delivery" data={summary.delivery} />
        </div>
        <div className="lg:col-span-3">
          <SubSkillHeatmap items={summary.subSkillHeatmap} />
        </div>
        <div className="lg:col-span-3">
          <Quadrant q={summary.quadrant} />
        </div>
        <div className="lg:col-span-3">
          <DeliveryProfile profile={summary.deliveryProfile} />
        </div>
        <div className="lg:col-span-3">
          <Consistency consistency={summary.consistency} />
        </div>
        <div className="lg:col-span-6">
          <PriorityActions actions={summary.priorityActions} />
        </div>
      </div>

      {/* Question-by-question review (inline accordion) */}
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          Question-by-question review
        </h2>
        <div className="space-y-2">
          {questions.map((q) => {
            const isOpen = expandedQ === q.index;
            const coverageRatio = q.coverage.hit / q.coverage.total;
            const coverageCls =
              coverageRatio >= 0.66
                ? "text-emerald-600 bg-emerald-500/10"
                : coverageRatio >= 0.33
                  ? "text-amber-600 bg-amber-500/10"
                  : "text-destructive bg-destructive/10";
            return (
              <div
                key={q.index}
                className={cn(
                  "overflow-hidden rounded-xl border bg-card transition-colors",
                  isOpen ? "border-primary/40 shadow-md" : "border-border",
                )}
              >
                <button
                  type="button"
                  onClick={() => setExpandedQ(isOpen ? null : q.index)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-muted/30"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-foreground">
                      Q{q.index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {q.text}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <Pill>{q.subSkillTag}</Pill>
                        <Pill>{q.difficulty}</Pill>
                        <Pill>Bloom: {q.bloomLevel}</Pill>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", coverageCls)}>
                      {q.coverage.hit}/{q.coverage.total}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-muted-foreground transition-transform",
                        isOpen && "rotate-180 text-primary",
                      )}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-border bg-background/30 p-4">
                    {/* Metric strip */}
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      <MiniMetric label="Knowledge" value={q.knowledgeScore} />
                      <MiniMetric label="Delivery" value={q.deliveryScore} />
                      <MiniMetric label="Tech relevancy" value={q.relevancyScore} />
                      <MiniMetric label="Term match" value={q.termMatchScore} />
                    </div>

                    {/* Recording + transcript/better answer */}
                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="rounded-lg border border-border/60 bg-card p-3">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          Your recording
                        </div>
                        {q.videoUrl ? (
                          <video
                            key={q.videoUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="mt-1.5 aspect-video w-full rounded-md bg-black"
                            src={q.videoUrl}
                          />
                        ) : (
                          <div className="mt-1.5 flex aspect-video w-full items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                            Recording unavailable
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-3">
                        <div className="rounded-lg border border-border/60 bg-card p-3">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            Your transcript
                          </div>
                          <p className="mt-1 line-clamp-4 text-xs leading-relaxed text-foreground">
                            {q.transcript}
                          </p>
                        </div>
                        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                          <div className="text-[10px] font-medium uppercase tracking-wider text-primary">
                            Better answer
                          </div>
                          <p className="mt-1 line-clamp-4 text-xs leading-relaxed text-foreground">
                            {q.modelAnswer}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Coverage chips */}
                    <div>
                      <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        Coverage
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {q.coverage.points.map((p, i) => (
                          <span
                            key={i}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]",
                              p.hit
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                : "border-border bg-muted text-muted-foreground",
                            )}
                          >
                            {p.hit ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {p.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Gaps + Misconceptions */}
                    <div className="grid gap-3 lg:grid-cols-2">
                      <GapList
                        title="Gaps"
                        items={q.gaps.filter((g) => g.kind === "gap").map((g) => g.label)}
                        tone="amber"
                      />
                      <GapList
                        title="Misconceptions"
                        items={q.gaps.filter((g) => g.kind === "misconception").map((g) => g.label)}
                        tone="destructive"
                      />
                    </div>

                    {/* Open full view */}
                    <div className="flex justify-end">
                      <FullViewLink
                        mode={mode}
                        subjectId={subjectId}
                        attemptId={attemptId}
                        qIndex={q.index}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function FullViewLink({
  mode,
  subjectId,
  attemptId,
  qIndex,
}: {
  mode: AttemptMode;
  subjectId: string;
  attemptId: string;
  qIndex: number;
}) {
  const cls =
    "inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline";
  if (mode === "practice") {
    return (
      <Link
        to="/academic/dashboard/$subjectId/practice/$practiceId/report/q/$qIndex"
        params={{ subjectId, practiceId: attemptId, qIndex: String(qIndex) }}
        className={cls}
      >
        Open full question view <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    );
  }
  return (
    <Link
      to="/academic/dashboard/$subjectId/assessments/$assessmentId/report/q/$qIndex"
      params={{ subjectId, assessmentId: attemptId, qIndex: String(qIndex) }}
      className={cls}
    >
      Open full question view <ArrowUpRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  const tone = metricTone(value);
  return (
    <div className="rounded-lg border border-border/60 bg-card p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className={cn("mt-0.5 text-lg font-bold tabular-nums", tone.text)}>
        {value}
        <span className="ml-0.5 text-xs font-medium text-muted-foreground">/100</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", tone.bar)}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

function GapList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "amber" | "destructive";
}) {
  const dot = tone === "destructive" ? "bg-destructive" : "bg-amber-500";
  return (
    <div className="rounded-lg border border-border/60 bg-card p-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">None detected.</p>
      ) : (
        <ul className="mt-1.5 space-y-1">
          {items.map((g, i) => (
            <li key={i} className="flex items-start gap-2 text-xs text-foreground">
              <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
              <span>{g}</span>
            </li>
          ))}
        </ul>
      )}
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

function ScorePill({
  icon,
  label,
  data,
}: {
  icon: React.ReactNode;
  label: string;
  data: AssessmentSummary["knowledge"];
}) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <div className="flex items-baseline gap-1 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {data.score}
        </span>
      </div>
      <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", bandColor(data.band))}>
        {data.band}
      </span>
    </div>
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
    <div className="h-full rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {icon}
          </span>
          {label}
        </div>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", bandColor(data.band))}>
          {data.band}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-bold tabular-nums text-foreground">
          {data.score}
        </span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${data.score}%` }}
        />
      </div>
    </div>
  );
}

function SubSkillHeatmap({ items }: { items: AssessmentSummary["subSkillHeatmap"] }) {
  const sorted = [...items].sort((a, b) => a.scorePct - b.scorePct).slice(0, 4);
  return (
    <div className="h-full rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">Sub-skill heatmap</div>
        <div className="text-[10px] text-muted-foreground">Weakest first</div>
      </div>
      <div className="mt-3 space-y-2.5">
        {sorted.map((s) => (
          <div key={s.topic}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="truncate text-foreground">{s.topic}</span>
              <span className="font-semibold tabular-nums text-muted-foreground">
                {s.scorePct}%
              </span>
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
  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card p-4">
      <div className="text-sm font-semibold text-foreground">Confidence × Competence</div>
      <div className="relative mt-3 aspect-square w-full max-w-[200px] self-center rounded-lg border border-border bg-muted/30">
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
          style={{ left: `${q.confidence}%`, top: `${100 - q.competence}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{q.interpretation}</p>
    </div>
  );
}

function DeliveryProfile({ profile }: { profile: AssessmentSummary["deliveryProfile"] }) {
  return (
    <div className="h-full rounded-xl border border-border bg-card p-4">
      <div className="text-sm font-semibold text-foreground">Delivery profile</div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Tile label="Filler ratio" value={`${profile.fillerRatio}%`} />
        <Tile label="Speech rate" value={`${profile.wpm} wpm`} />
        <Tile label="Pause rate" value={`${profile.pauseRate}/min`} />
        <Tile label="Structure" value={`${profile.structureScore}/100`} />
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{profile.narrative}</p>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/50 p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}

function Consistency({ consistency }: { consistency: AssessmentSummary["consistency"] }) {
  const max = Math.max(...consistency.perQuestion, 100);
  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">Consistency</div>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
          <TrendingUp className="h-3 w-3" />
          {consistency.label}
        </span>
      </div>
      <div className="mt-3 flex h-20 items-end gap-1.5">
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
        <span>Q{consistency.perQuestion.length}</span>
      </div>
    </div>
  );
}

function PriorityActions({
  actions,
}: {
  actions: AcademicAssessmentSummary["priorityActions"];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold text-foreground">Top 3 priority actions</div>
          <div className="text-[11px] text-muted-foreground">The only things to act on this week</div>
        </div>
      </div>
      <ol className="mt-3 grid gap-2 lg:grid-cols-3">
        {actions.slice(0, 3).map((a, i) => (
          <li
            key={i}
            className="flex items-start gap-3 rounded-lg border border-border/60 bg-background/40 p-3"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">{a.title}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                    a.type === "knowledge"
                      ? "text-primary bg-primary/10"
                      : "text-amber-700 bg-amber-500/10",
                  )}
                >
                  {a.type === "knowledge" ? "Knowledge" : "Delivery"}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                {a.rationale}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
