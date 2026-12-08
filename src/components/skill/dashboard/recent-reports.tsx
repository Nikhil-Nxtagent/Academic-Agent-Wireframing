import { Link } from "@tanstack/react-router";
import { FileText, ArrowRight, Repeat, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ASSESSMENTS, SUBJECTS } from "../mock-data";

type Report = {
  id: string;
  kind: "Assessment" | "Practice";
  subject: string;
  chapter?: string;
  topic?: string;
  assessmentName: string;
  score: number;
  duration: string;
  ageLabel: string;
  reportHref: string;
  practiceHref: string;
};

function pseudo(seed: string, mod: number, add = 0): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return (h % mod) + add;
}

function buildReports(): Report[] {
  const reports: Report[] = [];

  const completedAssessments = ASSESSMENTS.filter((a) => a.status === "completed");
  const ageDays = [2, 6, 12];
  completedAssessments.slice(0, 3).forEach((a, i) => {
    reports.push({
      id: a.id,
      kind: "Assessment",
      subject: a.subject,
      assessmentName: `Round ${a.round}`,
      score: a.scorePct ?? 0,
      duration: `${pseudo(a.id, 25, 18)} min`,
      ageLabel: `${ageDays[i] ?? (i + 1) * 3}d ago`,
      reportHref: "/skill/improvements",
      practiceHref: "/skill/practice",
    });
  });

  if (reports.length < 3) {
    const candidates = SUBJECTS.filter((s) => s.scorePct > 0).slice(0, 3 - reports.length);
    candidates.forEach((s, i) => {
      const id = `as-syn-${s.id}`;
      reports.push({
        id,
        kind: "Assessment",
        subject: s.name,
        assessmentName: "Round 1",
        score: s.scorePct,
        duration: `${pseudo(id, 25, 18)} min`,
        ageLabel: `${(reports.length + i + 1) * 3}d ago`,
        reportHref: "/skill/improvements",
        practiceHref: "/skill/practice",
      });
    });
  }

  const practicePool = SUBJECTS.flatMap((s) =>
    s.chapters.flatMap((c) =>
      c.topics
        .filter((t) => t.score > 0)
        .map((t) => ({ subject: s.name, chapter: c.name, topic: t })),
    ),
  )
    .sort((a, b) => b.topic.score - a.topic.score)
    .slice(0, 3);

  practicePool.forEach((r, i) => {
    const id = `pr-${r.topic.id}`;
    reports.push({
      id,
      kind: "Practice",
      subject: r.subject,
      chapter: r.chapter,
      topic: r.topic.name,
      assessmentName: `Practice Set ${(pseudo(id, 3) + 1)}`,
      score: r.topic.score,
      duration: `${pseudo(id, 12, 6)} min`,
      ageLabel: `${(i + 1) * 2 + 1}d ago`,
      reportHref: "/skill/improvements",
      practiceHref: "/skill/practice",
    });
  });

  return reports.slice(0, 6);
}

function scoreColor(score: number) {
  if (score >= 60) return "text-emerald-600";
  if (score >= 40) return "text-amber-600";
  return "text-destructive";
}

function scoreRing(score: number) {
  if (score >= 60) return "ring-emerald-500/20 bg-emerald-500/5";
  if (score >= 40) return "ring-amber-500/20 bg-amber-500/5";
  return "ring-destructive/20 bg-destructive/5";
}

export function RecentReports() {
  const reports = buildReports();
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <div>
            <h3 className="text-base font-semibold text-foreground">Recent Reports</h3>
            <p className="text-xs text-muted-foreground">
              Your latest attempts, with quick links straight to the report
            </p>
          </div>
        </div>
        <Link to="/skill/improvements" className="text-xs text-primary hover:underline">
          See all
        </Link>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {reports.map((r) => (
          <ReportCard key={r.id} r={r} />
        ))}
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2 text-xs">
      <span className="w-20 shrink-0 text-muted-foreground">{label}</span>
      <span className="truncate font-medium text-foreground">{value}</span>
    </div>
  );
}

function ReportCard({ r }: { r: Report }) {
  const isAssessment = r.kind === "Assessment";
  return (
    <div className="group flex flex-col rounded-xl border border-border bg-background p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
            isAssessment
              ? "bg-primary/10 text-primary"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
          )}
        >
          {r.kind}
        </span>
        <span className="text-[11px] text-muted-foreground">{r.ageLabel}</span>
      </div>

      <div className={cn("mt-3 rounded-lg p-3 ring-1", scoreRing(r.score))}>
        <div className={cn("text-3xl font-bold tabular-nums leading-none", scoreColor(r.score))}>
          {r.score}%
        </div>
        <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          Score
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <MetaRow label="Subject" value={r.subject} />
        {r.chapter && <MetaRow label="Chapter" value={r.chapter} />}
        {r.topic && <MetaRow label="Topic" value={r.topic} />}
        <MetaRow label="Assessment" value={r.assessmentName} />
      </div>

      <div className="mt-3 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
        <Clock className="h-3 w-3" />
        {r.duration}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Link
          to={r.reportHref}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          View Report
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link
          to={r.practiceHref}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Repeat className="h-3.5 w-3.5" />
          Re-practice
        </Link>
      </div>
    </div>
  );
}
