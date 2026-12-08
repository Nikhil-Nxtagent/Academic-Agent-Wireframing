import { useEffect, useId, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { academicStudent, type AcademicSubject, type AcademicAssessment } from "./mock-data";
import { getAcademicSubjectDetail } from "./subject-detail";
import { WeeklyInsights } from "./dashboard/weekly-insights";
import { CommunicationInsights } from "./dashboard/communication-insights";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcademicAssessmentCard } from "./assessment-card";
import { AcademicTermProvider, useAcademicTerm } from "./term-context";

import iconPracticeTarget from "@/assets/icons/icon-practice-target.png";
import iconAssessClipboard from "@/assets/icons/icon-assess-clipboard.png";
import iconDashboardTiles from "@/assets/icons/icon-dashboard-tiles.png";
import iconUpcomingAssessments from "@/assets/icons/icon-upcoming-assessments.png";
import studentAvatar from "@/assets/student-avatar.png";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function AcademicDashboard() {
  return (
    <AcademicTermProvider>
      <DashboardInner />
    </AcademicTermProvider>
  );
}

function DashboardInner() {
  const { term, termId, setTermId, terms, isArchived } = useAcademicTerm();

  const details: { label: string; value: string }[] = [
    { label: "Roll No", value: academicStudent.rollNo },
    { label: "Batch", value: academicStudent.batch },
    { label: "Section", value: academicStudent.section },
  ];

  return (
    <div className="space-y-6">
      <header
        className="relative overflow-hidden rounded-2xl px-6 py-4 text-primary-foreground shadow-[var(--shadow-glow)]"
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
        <div className="relative z-10 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={studentAvatar}
              alt=""
              className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-white/20"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-medium uppercase tracking-wider text-primary-foreground/75">
                Academic profile
              </div>
              <h1 className="mt-0.5 text-xl font-bold leading-tight">{academicStudent.name}</h1>
              <p className="mt-0.5 truncate text-xs text-primary-foreground/80">
                {academicStudent.program}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-md bg-white/10 px-2.5 py-1 backdrop-blur-sm">
              <div className="text-[9px] font-medium uppercase tracking-wider text-primary-foreground/70">
                Semester
              </div>
              <Select value={termId} onValueChange={setTermId}>
                <SelectTrigger
                  className="h-5 w-auto min-w-[160px] border-0 bg-transparent px-0 py-0 text-xs font-semibold text-primary-foreground shadow-none hover:bg-transparent focus:ring-0 focus:ring-offset-0 [&>svg]:text-primary-foreground/80"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label} · {t.year}
                      {t.isCurrent ? " (Current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isArchived && (
              <div className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-primary-foreground/90 backdrop-blur-sm">
                Past semester — view only
              </div>
            )}
            {details.map((d) => (
              <div
                key={d.label}
                className="rounded-md bg-white/10 px-2.5 py-1 backdrop-blur-sm"
              >
                <div className="text-[9px] font-medium uppercase tracking-wider text-primary-foreground/70">
                  {d.label}
                </div>
                <div className="text-xs font-semibold text-primary-foreground">
                  {d.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-base font-semibold text-foreground">My Subjects</h2>
          <span className="text-xs text-muted-foreground">
            {term.subjects.length} subjects this semester
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {term.subjects.map((s) => (
            <SubjectCard key={s.id} subject={s} />
          ))}
        </div>
      </section>

      <UpcomingAssessmentsSection assessments={term.assessments} termId={termId} />

      <Tabs defaultValue="subjects" className="space-y-3">
        <TabsList>
          <TabsTrigger value="subjects">Subjects Analytics</TabsTrigger>
          <TabsTrigger value="communication">Communication</TabsTrigger>
        </TabsList>
        <TabsContent value="subjects" className="mt-0">
          <WeeklyInsights />
        </TabsContent>
        <TabsContent value="communication" className="mt-0">
          <div className="rounded-xl border border-border bg-card p-5">
            <CommunicationInsights />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

const PAGE_SIZE = 3;

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function parseAssessmentDate(s?: string): Date | null {
  if (!s) return null;
  const m = s.match(/^([A-Za-z]{3,})\s+(\d{1,2})/);
  if (!m) return null;
  const month = MONTHS[m[1].toLowerCase().slice(0, 3)];
  if (month === undefined) return null;
  const day = parseInt(m[2], 10);
  const now = new Date();
  return new Date(now.getFullYear(), month, day);
}

function countUpcomingThisWeek(assessments: AcademicAssessment[]): number {
  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let count = 0;
  let parsedAny = false;
  for (const a of assessments) {
    if (a.status !== "upcoming") continue;
    const d = parseAssessmentDate(a.opensOn ?? a.deadline);
    if (d) {
      parsedAny = true;
      if (d >= now && d <= weekFromNow) count++;
    }
  }
  if (!parsedAny) return assessments.filter((a) => a.status === "upcoming").length;
  return count;
}

function UpcomingAssessmentsSection({
  assessments,
  termId,
}: {
  assessments: ReturnType<typeof useAcademicTerm>["term"]["assessments"];
  termId: string;
}) {
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setPage(0);
    setOpen(false);
  }, [termId]);

  const total = assessments.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const visible = assessments.slice(start, end);
  const showPager = total > PAGE_SIZE;
  const thisWeek = countUpcomingThisWeek(assessments);

  return (
    <section className="space-y-3">
      <button
        type="button"
        onClick={() => total > 0 && setOpen((v) => !v)}
        disabled={total === 0}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/30 hover:bg-accent/30 disabled:cursor-default disabled:hover:border-border disabled:hover:bg-card"
      >
        <img
          src={iconUpcomingAssessments}
          alt=""
          className="h-10 w-10 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-foreground">Upcoming assessments</div>
          {total === 0 && (
            <div className="text-xs text-muted-foreground">No assessments scheduled</div>
          )}
        </div>
        {total > 0 && (
          <div className="flex shrink-0 items-center gap-4 pr-1">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
              <span className="text-base font-semibold tabular-nums leading-none text-foreground">
                {thisWeek}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                This week
              </span>
            </div>
            <span className="h-5 w-px bg-border" aria-hidden />
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tabular-nums leading-none text-foreground">
                {total}
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Total
              </span>
            </div>
          </div>
        )}
        {total > 0 && (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          />
        )}
      </button>

      {open && total > 0 && (
        <div className="space-y-3 pt-1">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((a) => (
              <AcademicAssessmentCard key={a.id} a={a} />
            ))}
          </div>
          {showPager && (
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <span className="text-xs tabular-nums text-muted-foreground">
                Showing {start + 1}–{end} of {total} · Page {safePage + 1} / {totalPages}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

type RagBucket = "empty" | "low" | "mid" | "high";

function scoreBucket(score: number): RagBucket {
  if (score <= 0) return "empty";
  if (score >= 70) return "high";
  if (score >= 45) return "mid";
  return "low";
}

const SCORE_GRADIENT_STOPS: Record<RagBucket, { from: string; to: string }> = {
  high: { from: "#6ee7b7", to: "#059669" },
  mid: { from: "#fcd34d", to: "#d97706" },
  low: { from: "#fb7185", to: "#dc2626" },
  empty: { from: "color-mix(in oklch, var(--muted-foreground) 35%, transparent)", to: "color-mix(in oklch, var(--muted-foreground) 15%, transparent)" },
};

const SCORE_TEXT_CLASS: Record<RagBucket, string> = {
  high: "text-emerald-600",
  mid: "text-amber-600",
  low: "text-rose-600",
  empty: "text-muted-foreground/60",
};

function SubjectRings({ score, completion }: { score: number; completion: number }) {
  const s = Math.max(0, Math.min(100, score));
  const c = Math.max(0, Math.min(100, completion));
  const rOuter = 26;
  const rInner = 18;
  const circOuter = 2 * Math.PI * rOuter;
  const circInner = 2 * Math.PI * rInner;
  const uid = useId().replace(/:/g, "");
  const scoreGradId = `sg-${uid}`;
  const compGradId = `cg-${uid}`;
  const glowId = `gl-${uid}`;
  const bucket = scoreBucket(s);
  const stops = SCORE_GRADIENT_STOPS[bucket];

  return (
    <div
      className="flex shrink-0 flex-col items-center"
      aria-label={`Score ${s}%, Completion ${c}%`}
    >
      <div className="relative h-14 w-14">
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90 overflow-visible">
          <defs>
            <linearGradient id={scoreGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={stops.from} />
              <stop offset="100%" stopColor={stops.to} />
            </linearGradient>
            <linearGradient id={compGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--primary-glow)" />
              <stop offset="100%" stopColor="var(--primary)" />
            </linearGradient>
            <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="1.1" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer track */}
          <circle
            cx="32"
            cy="32"
            r={rOuter}
            fill="transparent"
            strokeWidth={5}
            className="stroke-muted/70"
          />
          {/* Outer progress (score) */}
          <circle
            cx="32"
            cy="32"
            r={rOuter}
            fill="transparent"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={circOuter}
            strokeDashoffset={circOuter * (1 - s / 100)}
            stroke={`url(#${scoreGradId})`}
            filter={`url(#${glowId})`}
          />
          {/* Outer gloss highlight */}
          <circle
            cx="32"
            cy="32"
            r={rOuter + 1.3}
            fill="transparent"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * (rOuter + 1.3)}
            strokeDashoffset={2 * Math.PI * (rOuter + 1.3) * (1 - s / 100)}
            stroke="white"
            strokeOpacity={0.45}
          />

          {/* Inner track */}
          <circle
            cx="32"
            cy="32"
            r={rInner}
            fill="transparent"
            strokeWidth={5}
            className="stroke-muted/70"
          />
          {/* Inner progress (completion) */}
          <circle
            cx="32"
            cy="32"
            r={rInner}
            fill="transparent"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={circInner}
            strokeDashoffset={circInner * (1 - c / 100)}
            stroke={`url(#${compGradId})`}
            filter={`url(#${glowId})`}
          />
          {/* Inner gloss highlight */}
          <circle
            cx="32"
            cy="32"
            r={rInner + 1.3}
            fill="transparent"
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * (rInner + 1.3)}
            strokeDashoffset={2 * Math.PI * (rInner + 1.3) * (1 - c / 100)}
            stroke="white"
            strokeOpacity={0.45}
          />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
        </div>
      </div>
      <div className="mt-1.5 flex flex-col items-center gap-0.5 leading-none">
        <span className={`text-[8px] font-semibold uppercase tracking-wider ${SCORE_TEXT_CLASS[bucket]}`}>
          Score
        </span>
        <span className="text-[8px] font-semibold uppercase tracking-wider text-primary">
          Completion
        </span>
      </div>
    </div>
  );
}


function SubjectCard({ subject }: { subject: AcademicSubject }) {
  const focus = useMemo(() => {
    const detail = getAcademicSubjectDetail(subject.id);
    if (!detail) return { practiceId: undefined, assessmentId: undefined };
    const nextPractice =
      detail.practiceItems.find((p) => p.attemptedAt === null) ??
      detail.practiceItems[0];
    const nextAssessment =
      detail.assessmentItems.find((a) => a.attemptedAt === null) ??
      detail.assessmentItems[0];
    return {
      practiceId: nextPractice?.id,
      assessmentId: nextAssessment?.id,
    };
  }, [subject.id]);

  return (
    <div className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/30">
      <Link
        to="/academic/dashboard/$subjectId"
        params={{ subjectId: subject.id }}
        className="flex items-center gap-4"
      >
        <SubjectRings score={subject.scorePct} completion={subject.completionPct} />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
            {subject.name}
          </div>
          <div className="mt-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {subject.code}
          </div>
        </div>
      </Link>
      <div className="flex items-center gap-1.5 border-t border-border/60 pt-3">
        <Button
          asChild
          size="sm"
          variant="ghost"
          className="h-7 flex-1 px-2 text-[11px] [&_svg]:size-3.5 [&_img]:h-4 [&_img]:w-4 [&_img]:object-contain"
        >
          <Link
            to="/academic/dashboard/$subjectId/practice"
            params={{ subjectId: subject.id }}
            search={focus.practiceId ? { focus: focus.practiceId } : undefined}
          >
            <img src={iconPracticeTarget} alt="" />
            Practice
          </Link>
        </Button>
        <Button
          asChild
          size="sm"
          variant="ghost"
          className="h-7 flex-1 px-2 text-[11px] [&_svg]:size-3.5 [&_img]:h-4 [&_img]:w-4 [&_img]:object-contain"
        >
          <Link
            to="/academic/dashboard/$subjectId/assessments"
            params={{ subjectId: subject.id }}
            search={focus.assessmentId ? { focus: focus.assessmentId } : undefined}
          >
            <img src={iconAssessClipboard} alt="" />
            Assess
          </Link>
        </Button>
        <Button
          asChild
          size="sm"
          variant="ghost"
          className="h-7 flex-1 px-2 text-[11px] [&_svg]:size-3.5 [&_img]:h-4 [&_img]:w-4 [&_img]:object-contain"
        >
          <Link
            to="/academic/dashboard/$subjectId"
            params={{ subjectId: subject.id }}
          >
            <img src={iconDashboardTiles} alt="" />
            Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}


