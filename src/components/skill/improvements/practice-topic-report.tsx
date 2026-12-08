import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  Clock,
  Library,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardShell } from "../subject-card";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { cn } from "@/lib/utils";
import { getTopicPracticeReport, getTopicAssessmentEntry } from "./mock-data";
import type { Assessment } from "../mock-data";



function band(n: number) {
  if (n >= 70) return { label: "Strong", cls: "text-emerald-600 bg-emerald-500/10" };
  if (n >= 45) return { label: "Developing", cls: "text-amber-600 bg-amber-500/10" };
  if (n > 0) return { label: "Needs work", cls: "text-destructive bg-destructive/10" };
  return { label: "Not attempted", cls: "text-muted-foreground bg-muted" };
}

function barColor(n: number) {
  if (n >= 70) return "bg-emerald-500";
  if (n >= 45) return "bg-amber-500";
  return "bg-destructive";
}

export function PracticeTopicReport({
  subjectId,
  topicId,
}: {
  subjectId: string;
  topicId: string;
}) {
  const report = getTopicPracticeReport(subjectId, topicId);
  const aEntry = getTopicAssessmentEntry(subjectId, topicId);
  if (!report) {
    return <div className="text-sm text-muted-foreground">Topic not found.</div>;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/skill/improvements/practice/$subjectId"
        params={{ subjectId }}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {report.subjectName}
      </Link>

      <header
        className="relative overflow-hidden rounded-2xl p-8 text-primary-foreground shadow-[var(--shadow-glow)]"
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
        <div className="relative z-10">
          <div className="text-xs uppercase tracking-wider text-primary-foreground/80">
            {report.subjectName} · {report.chapterName}
          </div>
          <h1 className="mt-1 text-2xl font-bold">{report.topicName}</h1>
          {report.attempted ? (
            <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">
              {report.narrative}
            </p>
          ) : (
            <p className="mt-2 max-w-3xl text-sm text-primary-foreground/85">
              You haven't attempted this topic yet. Once you practice, your trend and
              accuracy will show up here.
            </p>
          )}
        </div>
      </header>

      {!report.attempted ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <div className="text-base font-semibold text-foreground">No practice attempts yet</div>
          <p className="mt-1 text-sm text-muted-foreground">
            Practice this topic from the Skill Agent practice flow to start building a report.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Latest score" value={`${report.latestScore}%`} band={band(report.latestScore)} />
            <Kpi label="Best score" value={`${report.bestScore}%`} band={band(report.bestScore)} />
            <Kpi label="Attempts" value={String(report.attempts)} />
            <Kpi label="Avg time / Q" value={`${report.avgTimePerQ}s`} />
          </div>

          <section className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-base font-semibold text-foreground">Score trend</div>
                <p className="text-xs text-muted-foreground">
                  Score across your last {report.attempts} attempts.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                <TrendingUp className="h-3 w-3" />
                Latest {report.latestScore}%
              </span>
            </div>
            <div className="mt-4 h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report.trend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="attempt"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `#${v}`}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      fontSize: 12,
                    }}
                    formatter={(v: number) => [`${v}%`, "Score"]}
                    labelFormatter={(v) => `Attempt #${v}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "var(--primary)" }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-card p-5">
              <div className="text-base font-semibold text-foreground">
                Accuracy by difficulty
              </div>
              <p className="text-xs text-muted-foreground">
                How you score on Easy / Medium / Hard variants.
              </p>
              <div className="mt-4 space-y-3">
                {report.accuracyByDifficulty.map((d) => (
                  <div key={d.difficulty}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-foreground">{d.difficulty}</span>
                      <span className="font-semibold tabular-nums text-muted-foreground">
                        {d.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all", barColor(d.pct))}
                        style={{ width: `${d.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-border bg-card p-5">
              <div className="text-base font-semibold text-foreground">Bloom levels</div>
              <p className="text-xs text-muted-foreground">
                Performance by cognitive skill level (target dashed).
              </p>
              <div className="mt-4 space-y-3">
                {report.bloom.map((b) => (
                  <div key={b.axis}>
                    <div className="mb-1 flex items-baseline justify-between text-xs">
                      <span className="font-medium text-foreground">{b.axis}</span>
                      <span className="tabular-nums text-foreground">
                        {b.value}%{" "}
                        <span className="text-muted-foreground">· target {b.target}%</span>
                      </span>
                    </div>
                    <div className="relative h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${b.value}%` }}
                      />
                      <div
                        className="absolute top-[-2px] h-[10px] border-l border-dashed"
                        style={{
                          left: `${b.target}%`,
                          borderColor: "var(--chart-2, var(--foreground))",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

        </>
      )}

      {aEntry && aEntry.assessments.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Assessments for this topic
            </h2>
            <p className="text-xs text-muted-foreground">
              Open any completed attempt to see the summary and question-by-question review.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {aEntry.assessments.map((a) => (
              <AssessmentCard
                key={a.id}
                assessment={a}
                subjectId={subjectId}
                topicId={topicId}
                topicName={aEntry.topicName}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Kpi({
  label,
  value,
  band,
}: {
  label: string;
  value: string;
  band?: { label: string; cls: string };
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums text-foreground">{value}</span>
        {band && (
          <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-medium", band.cls)}>
            {band.label}
          </span>
        )}
      </div>
    </div>
  );
}

function AssessmentCard({
  assessment,
  subjectId,
  topicId,
  topicName,
}: {
  assessment: Assessment;
  subjectId: string;
  topicId: string;
  topicName: string;
}) {
  const title = `${assessment.subject} — ${topicName}: Round ${assessment.round}`;
  const description = `Round ${assessment.round} assessment focused on ${topicName}. Mix of recall, application, and analysis questions.`;
  const isCompleted = assessment.status === "completed";

  let action: React.ReactNode = null;
  let banner: React.ReactNode = null;

  if (isCompleted) {
    action = (
      <Button className="w-full bg-emerald-600 text-white hover:bg-emerald-600/90">
        View Report
        <ArrowRight className="h-4 w-4" />
      </Button>
    );
  } else if (assessment.status === "missed") {
    banner = (
      <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>The deadline has passed, so you can no longer attempt this assessment.</span>
      </div>
    );
  } else if (assessment.status === "ongoing") {
    action = (
      <Button className="w-full" disabled>
        Start Assessment
        <ArrowRight className="h-4 w-4" />
      </Button>
    );
  } else {
    banner = (
      <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
        Opens on {assessment.deadline}
      </div>
    );
  }

  const scoreLine = isCompleted && assessment.scorePct != null && (
    <div className="flex items-baseline gap-2">
      <span className="text-2xl font-bold tabular-nums text-foreground">
        {assessment.scorePct}%
      </span>
      <span className="text-[11px] text-muted-foreground">score</span>
    </div>
  );

  const inner = (
    <CardShell
      icon={<Library className="h-5 w-5 text-primary" />}
      title={title}
      description={description}
      meta={[
        { icon: <Clock className="h-3.5 w-3.5" />, label: assessment.durationLabel },
      ]}
      banner={
        <>
          <p className="text-xs text-muted-foreground">
            {assessment.status === "missed" || isCompleted
              ? `This assessment closed on ${assessment.closeDate}`
              : `Assessment deadline: ${assessment.deadline}`}
          </p>
          {scoreLine}
          {banner}
        </>
      }
      action={action}
    />
  );

  if (!isCompleted) return <div>{inner}</div>;
  return (
    <Link
      to="/skill/improvements/practice/$subjectId/topic/$topicId/$assessmentId"
      params={{ subjectId, topicId, assessmentId: assessment.id }}
      className="block transition-transform hover:-translate-y-0.5"
    >
      {inner}
    </Link>
  );
}
