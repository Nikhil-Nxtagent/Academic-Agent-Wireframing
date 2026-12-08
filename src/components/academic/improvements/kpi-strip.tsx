import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Filter,
  Layers,
  ClipboardList,
  Trophy,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AcademicSubjectDetail } from "@/components/academic/subject-detail";
import type { Mode, ReportItem } from "./report-model";
import { bandOf } from "./filters";
import { buildWeakAreas, WeakAreasDialog } from "./weak-areas-dialog";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "primary" | "indigo";
}) {
  return (
    <div className="flex flex-1 items-start gap-3 rounded-2xl border border-border bg-card p-4">
      <span
        aria-hidden
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
          tone === "primary"
            ? "bg-primary/10 text-primary"
            : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
        )}
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div className="min-w-0">
        <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
        <div className="mt-1 text-3xl font-bold tabular-nums text-foreground">{value}</div>
        {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
      </div>
    </div>
  );
}

const BAND_META = {
  strong: {
    label: "Strong",
    range: "70% and above",
    Icon: Trophy,
    dot: "bg-emerald-500",
    fill: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    active: "border-emerald-500/50 bg-emerald-500/10",
  },
  developing: {
    label: "Developing",
    range: "45% – 69%",
    Icon: TrendingUp,
    dot: "bg-amber-500",
    fill: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    active: "border-amber-500/50 bg-amber-500/10",
  },
  weak: {
    label: "Needs work",
    range: "below 45%",
    Icon: AlertTriangle,
    dot: "bg-destructive",
    fill: "bg-destructive",
    text: "text-destructive",
    active: "border-destructive/50 bg-destructive/10",
  },
} as const;

type BandKey = keyof typeof BAND_META;

export function KpiStrip({
  mode,
  visible,
  total,
  filtered,
  details,
  totalTopics,
  totalSubjects,
  onPickBand,
  onPickSubject,
  activeBand,
}: {
  mode: Mode;
  visible: ReportItem[];
  total: number;
  filtered: boolean;
  details: AcademicSubjectDetail[];
  totalTopics: number;
  totalSubjects: number;
  onPickBand: (band: string) => void;
  onPickSubject: (subjectId: string) => void;
  activeBand: string;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialKey, setInitialKey] = useState<string | null>(null);

  const coverage =
    mode === "assessments"
      ? {
          label: "Subjects covered",
          value: `${new Set(visible.map((r) => r.subjectId)).size}/${totalSubjects}`,
        }
      : {
          label: "Topics practised",
          value: `${
            new Set(visible.map((r) => `${r.subjectId}::${r.topicName ?? r.title}`)).size
          }/${totalTopics}`,
        };

  const subjectIds = useMemo(
    () => new Set(visible.map((r) => r.subjectId)),
    [visible],
  );
  const weakAreas = useMemo(
    () => buildWeakAreas(details, subjectIds),
    [details, subjectIds],
  );
  const topWeak = weakAreas.slice(0, 3);

  const mix = visible.reduce(
    (acc, r) => {
      acc[bandOf(r.score) as BandKey] += 1;
      return acc;
    },
    { strong: 0, developing: 0, weak: 0 } as Record<BandKey, number>,
  );
  const mixTotal = Math.max(1, visible.length);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
        <div className="flex flex-col gap-3">
        <StatCard
          label={mode === "assessments" ? "Assessment reports" : "Practice reports"}
          value={String(visible.length)}
          hint={filtered ? `of ${total} total` : "all attempts"}
          icon={ClipboardList}
        />
        <StatCard
          label={coverage.label}
          value={coverage.value}
          hint="based on the reports in view"
          icon={Layers}
          tone="indigo"
        />

        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-destructive/10 text-destructive">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-foreground">Weakest areas</div>
                <div className="text-[11px] text-muted-foreground">
                  Topics below 45% — open a plan to fix them step by step.
                </div>
              </div>
            </div>
            {weakAreas.length > 3 && (
              <button
                type="button"
                onClick={() => {
                  setInitialKey(null);
                  setDialogOpen(true);
                }}
                className="shrink-0 text-[11px] font-medium text-primary hover:underline"
              >
                View all {weakAreas.length}
              </button>
            )}
          </div>

          {topWeak.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-500/5 px-3 py-4 text-sm text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              All clear — nothing below 45% in view.
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {topWeak.map((a) => (
                <li
                  key={a.key}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background px-3 py-2"
                >
                  <span className="w-11 shrink-0 text-sm font-bold tabular-nums text-destructive">
                    {a.score}%
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-foreground">
                      {a.topicName}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {a.subjectCode} · {a.chapterName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPickSubject(a.subjectId)}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Filter className="h-3 w-3" />
                    Filter
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInitialKey(a.key);
                      setDialogOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    Fix this
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Score mix
          </div>
          <div className="text-[11px] text-muted-foreground">
            {activeBand === "all"
              ? "Tap a band to show only those reports"
              : `Showing only ${BAND_META[activeBand as BandKey]?.label.toLowerCase() ?? activeBand} reports · tap again to clear`}
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(Object.keys(BAND_META) as BandKey[]).map((band) => {
            const meta = BAND_META[band];
            const count = mix[band];
            const pct = Math.round((count / mixTotal) * 100);
            const active = activeBand === band;
            return (
              <button
                key={band}
                type="button"
                aria-pressed={active}
                onClick={() => onPickBand(active ? "all" : band)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all",
                  active
                    ? cn(meta.active, "shadow-sm")
                    : "border-border bg-background hover:border-primary/30 hover:bg-muted/40",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn("h-2.5 w-2.5 rounded-full", meta.dot)} />
                  <span className="text-sm font-medium text-foreground">{meta.label}</span>
                  <meta.Icon aria-hidden className={cn("h-3.5 w-3.5", meta.text)} />
                  {active && <Check className="ml-auto h-3.5 w-3.5 text-foreground" />}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tabular-nums text-foreground">
                    {count}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {pct}% of reports
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", meta.fill)}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[10px] text-muted-foreground">{meta.range}</div>
              </button>
            );
          })}
        </div>
      </div>

      <WeakAreasDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        areas={weakAreas}
        details={details}
        initialKey={initialKey}
      />
    </div>
  );
}
