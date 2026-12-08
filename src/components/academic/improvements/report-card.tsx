import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  History,
  Mic,
  Repeat,
  Sparkles,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatDate,
  formatDuration,
  relativeDay,
  type ReportItem,
} from "./report-model";

export function scoreColor(score: number) {
  if (score >= 70) return "text-emerald-600";
  if (score >= 45) return "text-amber-600";
  return "text-destructive";
}

export function scoreSurface(score: number) {
  if (score >= 70) return "ring-emerald-500/20 bg-emerald-500/5";
  if (score >= 45) return "ring-amber-500/20 bg-amber-500/5";
  return "ring-destructive/20 bg-destructive/5";
}

export function scoreFill(score: number) {
  if (score >= 70) return "bg-emerald-500";
  if (score >= 45) return "bg-amber-500";
  return "bg-destructive";
}

function scoreStroke(score: number) {
  if (score >= 70) return "text-emerald-500";
  if (score >= 45) return "text-amber-500";
  return "text-destructive";
}

function bandName(score: number) {
  if (score >= 70) return "Strong";
  if (score >= 45) return "Developing";
  return "Needs work";
}


function ScoreRing({ score }: { score: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  return (
    <div className="relative h-[68px] w-[68px] shrink-0">
      <svg viewBox="0 0 68 68" className="h-full w-full -rotate-90">
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          strokeWidth="6"
          className="stroke-muted"
        />
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke="currentColor"
          className={scoreStroke(score)}
          strokeDasharray={`${(pct / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className={cn("text-base font-bold tabular-nums", scoreColor(score))}>
          {score}%
        </span>
      </div>
    </div>
  );
}

export function KindBadge({ kind }: { kind: ReportItem["kind"] }) {
  const cls =
    kind === "Practice"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      : kind === "Viva voce"
        ? "bg-violet-500/10 text-violet-700 dark:text-violet-300"
        : "bg-primary/10 text-primary";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
        cls,
      )}
    >
      {kind === "Viva voce" && <Mic className="h-3 w-3" />}
      {kind}
    </span>
  );
}

export function DeltaChip({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
        First attempt
      </span>
    );
  }
  const up = delta > 0;
  const flat = delta === 0;
  const Icon = flat ? Target : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
        flat
          ? "bg-muted text-muted-foreground"
          : up
            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            : "bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="h-3 w-3" />
      {flat ? "Same as last" : `${up ? "+" : ""}${delta} vs last`}
    </span>
  );
}

export function ViewReportLink({
  r,
  className,
  children,
}: {
  r: ReportItem;
  className?: string;
  children: React.ReactNode;
}) {
  if (r.mode === "assessments") {
    return (
      <Link
        to="/academic/dashboard/$subjectId/assessments/$assessmentId/result"
        params={r.params as { subjectId: string; assessmentId: string }}
        className={className}
      >
        {children}
      </Link>
    );
  }
  return (
    <Link
      to="/academic/dashboard/$subjectId/practice/$practiceId/result"
      params={r.params as { subjectId: string; practiceId: string }}
      className={className}
    >
      {children}
    </Link>
  );
}

export function RetakeLink({
  r,
  className,
  children,
}: {
  r: ReportItem;
  className?: string;
  children: React.ReactNode;
}) {
  if (r.mode === "assessments") {
    return (
      <Link
        to="/academic/dashboard/$subjectId/assessments"
        params={{ subjectId: r.subjectId }}
        className={className}
      >
        {children}
      </Link>
    );
  }
  return (
    <Link
      to="/academic/dashboard/$subjectId/practice"
      params={{ subjectId: r.subjectId }}
      className={className}
    >
      {children}
    </Link>
  );
}

function Fact({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
      {icon}
      {label}
    </span>
  );
}

/** Dots for each attempt of the same test, oldest to newest. */
export function AttemptTrail({ r }: { r: ReportItem }) {
  const all = [
    ...r.history,
    { attemptNo: r.attemptNo, score: r.score, timestamp: r.timestamp },
  ];
  return (
    <div className="flex items-center gap-1.5">
      {all.map((a, i) => {
        const latest = i === all.length - 1;
        return (
          <span
            key={`${a.attemptNo}-${a.timestamp}`}
            title={`Attempt ${a.attemptNo} · ${a.score}% · ${formatDate(a.timestamp)}`}
            className={cn(
              "grid h-5 min-w-[2.1rem] place-items-center rounded-full px-1 text-[9px] font-semibold tabular-nums",
              latest
                ? cn(scoreFill(a.score), "text-background")
                : "bg-muted text-muted-foreground",
            )}
          >
            {a.score}%
          </span>
        );
      })}
    </div>
  );
}

export function ReportCard({ r }: { r: ReportItem }) {
  const duration = formatDuration(r.seconds);
  const [openHistory, setOpenHistory] = useState(false);
  const repeated = r.attemptCount > 1;

  return (
    <div className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      {/* Header: score ring + band */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <ScoreRing score={r.score} />
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1",
            scoreSurface(r.score),
            scoreColor(r.score),
          )}
        >
          {bandName(r.score)}
        </span>
      </div>

      {/* Body */}
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <KindBadge kind={r.kind} />
          {r.adaptive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3 w-3" />
              Adaptive
            </span>
          )}
          {repeated && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
              <History className="h-3 w-3" />
              Attempt {r.attemptNo} of {r.attemptCount}
            </span>
          )}
        </div>
        <h3 className="mt-2 line-clamp-2 text-base font-bold leading-tight text-foreground">
          {r.title}
        </h3>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {r.subjectCode} · {r.subjectName} · {r.chapterName}
        </p>

        {/* Meta */}
        <div className="mt-5 grid grid-cols-2 gap-y-2.5 border-t border-border/60 pt-4">
          {r.correct !== null && r.total !== null && (
            <Fact
              icon={<CheckCircle2 className="h-4 w-4" />}
              label={`${r.correct}/${r.total} correct`}
            />
          )}
          {duration && <Fact icon={<Clock className="h-4 w-4" />} label={duration} />}
          {r.difficulty && <Fact icon={<Target className="h-4 w-4" />} label={r.difficulty} />}
          <div className="col-span-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground/80">
            <span>
              {formatDate(r.timestamp)} · {relativeDay(r.timestamp)}
            </span>
            <span className="text-muted-foreground/40">·</span>
            <DeltaChip delta={r.delta} />
          </div>
        </div>

        {r.weakTopic && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Weakest area: <span className="font-medium text-destructive">{r.weakTopic}</span>
          </p>
        )}

        {repeated && (
          <div className="mt-3 rounded-xl bg-muted/40 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <AttemptTrail r={r} />
              <button
                type="button"
                onClick={() => setOpenHistory((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary"
              >
                {openHistory ? "Hide" : "Earlier attempts"}
                <ChevronDown
                  className={cn("h-3.5 w-3.5 transition-transform", openHistory && "rotate-180")}
                />
              </button>
            </div>
            {openHistory && (
              <ul className="mt-2 space-y-1 border-t border-border/60 pt-2">
                {[...r.history].reverse().map((a, i, arr) => {
                  const prev = arr[i + 1];
                  const d = prev ? a.score - prev.score : null;
                  return (
                    <li
                      key={`${a.attemptNo}-${a.timestamp}`}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="text-muted-foreground">
                        Attempt {a.attemptNo} · {formatDate(a.timestamp)}
                      </span>
                      <span className="flex items-center gap-2">
                        {d !== null && (
                          <span
                            className={cn(
                              "tabular-nums",
                              d > 0
                                ? "text-emerald-600"
                                : d < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                            )}
                          >
                            {d > 0 ? "+" : ""}
                            {d}
                          </span>
                        )}
                        <span className={cn("font-semibold tabular-nums", scoreColor(a.score))}>
                          {a.score}%
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="mt-6 flex gap-2.5">
        <ViewReportLink
          r={r}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <FileText className="h-4 w-4" />
          View report
          <ArrowRight className="h-4 w-4" />
        </ViewReportLink>
        <RetakeLink
          r={r}
          className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-3.5 py-2.5 text-foreground transition-colors hover:border-primary/40 hover:bg-muted hover:text-primary"
        >
          <Repeat className="h-4 w-4" />
          <span className="sr-only">
            {r.mode === "assessments" ? "Retake" : "Re-practice"}
          </span>
        </RetakeLink>
      </div>
    </div>
  );
}
