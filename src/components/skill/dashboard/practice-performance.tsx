import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Radar,
  RadarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { ClipboardCheck, ShieldCheck, Info, MessageSquare, ChevronRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { currentUser } from "@/lib/user";
import {
  SUBJECTS,
  PRACTICE_PERFORMANCE,
  PRACTICE_COMM,
  BLOOM_RADAR,
  type Subject,
  type Chapter,
} from "../mock-data";
import { cn } from "@/lib/utils";

export function PracticePerformance() {
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [chapterId, setChapterId] = useState<string | null>(null);

  const subject = subjectId ? (SUBJECTS.find((s) => s.id === subjectId) ?? null) : null;
  const chapter =
    subject && chapterId ? (subject.chapters.find((c) => c.id === chapterId) ?? null) : null;

  const p = PRACTICE_PERFORMANCE;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold text-foreground">
          Hello <span className="text-primary">{currentUser.name}</span>
        </h2>
        <div className="w-48">
          <Select
            value={subjectId ?? "all"}
            onValueChange={(v) => setSubjectId(v === "all" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {SUBJECTS.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                Your Overall Technical Score <Info className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-1 text-3xl font-bold text-foreground">{p.overallScorePct}%</div>
            <Progress value={p.overallScorePct} className="mt-3 h-2.5" />
          </div>

          <CommunicationSummaryCard />
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-medium text-foreground">Practice Activity</div>
          <div className="text-xs text-muted-foreground">Overall progress across the platform</div>
          <SemiGauge value={p.completionPct} />
          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <StatRow
              icon={<ClipboardCheck className="h-4 w-4 text-primary" />}
              label="Total Tests Available"
              value={p.totalTestsAvailable}
            />
            <StatRow
              icon={<ShieldCheck className="h-4 w-4 text-primary" />}
              label="Total Tests Completed"
              value={p.totalTestsCompleted}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
          <div className="text-sm font-medium text-foreground">Overall Skill Level Breakdown</div>
          <div className="text-xs text-muted-foreground">
            Your performance across Bloom's Taxonomy levels
          </div>
          <div className="h-[360px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={BLOOM_RADAR}
                outerRadius="70%"
                margin={{ top: 24, right: 80, bottom: 24, left: 80 }}
              >
                <PolarGrid stroke="var(--border)" strokeDasharray="3 3" />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "var(--foreground)" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  dataKey="value"
                  stroke="var(--primary)"
                  fill="var(--primary)"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-medium text-foreground">Completion Percentage</div>
          <div className="mt-4 space-y-4">
            <CompletionRow
              label="Topics"
              done={p.topicCompletion.done}
              total={p.topicCompletion.total}
              color="bg-emerald-500"
            />
            <CompletionRow
              label="Chapters"
              done={p.chapterCompletion.done}
              total={p.chapterCompletion.total}
              color="bg-emerald-500"
            />
            <CompletionRow
              label="Subjects"
              done={p.subjectCompletion.done}
              total={p.subjectCompletion.total}
              color="bg-amber-500"
            />
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-foreground">Subject wise analysis</h3>
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          <ColumnList
            title="Subjects"
            items={SUBJECTS.map((s) => ({
              id: s.id,
              name: s.name,
              score: s.scorePct,
              completion: s.completionPct,
              active: s.id === subjectId,
            }))}
            onSelect={(id) => {
              setSubjectId(id);
              setChapterId(null);
            }}
          />
          <ChaptersColumn subject={subject} chapterId={chapterId} onSelect={setChapterId} />
          <TopicsColumn chapter={chapter} />
        </div>
      </div>
    </div>
  );
}

function StatRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm text-foreground">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
          {icon}
        </span>
        {label}
      </div>
      <div className="text-lg font-semibold tabular-nums text-foreground">{value}</div>
    </div>
  );
}

function SemiGauge({ value }: { value: number }) {
  const angle = (value / 100) * 180;
  const r = 70;
  const cx = 90;
  const cy = 90;
  const rad = (Math.PI * (180 - angle)) / 180;
  const x = cx + r * Math.cos(rad);
  const y = cy - r * Math.sin(rad);
  return (
    <div className="mt-2 flex flex-col items-center">
      <svg viewBox="0 0 180 100" className="w-full max-w-[220px]">
        <path
          d={`M 20 90 A ${r} ${r} 0 0 1 160 90`}
          stroke="var(--muted)"
          strokeWidth="10"
          fill="none"
        />
        <path
          d={`M 20 90 A ${r} ${r} 0 0 1 ${x} ${y}`}
          stroke="oklch(0.6 0.18 145)"
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
        />
        <text
          x="90"
          y="80"
          textAnchor="middle"
          className="fill-foreground"
          fontSize="20"
          fontWeight="700"
        >
          {value}%
        </text>
      </svg>
      <div className="mt-1 flex w-full max-w-[220px] justify-between text-[10px] text-muted-foreground">
        <span>0</span>
        <span>20</span>
        <span>40</span>
        <span>60</span>
        <span>80</span>
        <span>100</span>
      </div>
    </div>
  );
}

function CompletionRow({
  label,
  done,
  total,
  color,
}: {
  label: string;
  done: number;
  total: number;
  color: string;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-foreground">{label}</span>
        <span className="tabular-nums text-foreground">{pct}%</span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        {done} out of {total} {label.toLowerCase()} completed
      </div>
    </div>
  );
}

function ColumnList({
  title,
  items,
  onSelect,
}: {
  title: string;
  items: { id: string; name: string; score: number; completion: number; active?: boolean }[];
  onSelect: (id: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-1.5 text-sm font-medium text-foreground">
        <span>📚</span> {title}
      </div>
      <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => onSelect(it.id)}
            className={cn(
              "w-full rounded-lg border border-border p-3 text-left transition-colors hover:border-primary/40",
              it.active && "border-primary/60 bg-primary/5",
            )}
          >
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">{it.name}</span>
            </div>
            <RowBar label="Score" value={it.score} />
            <RowBar label="Completion" value={it.completion} />
          </button>
        ))}
      </div>
    </div>
  );
}

function RowBar({ label, value }: { label: string; value: number }) {
  const color = value >= 60 ? "bg-emerald-500" : value >= 40 ? "bg-amber-500" : "bg-destructive";
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums">{value}%</span>
      </div>
      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function ChaptersColumn({
  subject,
  chapterId,
  onSelect,
}: {
  subject: Subject | null;
  chapterId: string | null;
  onSelect: (id: string) => void;
}) {
  if (!subject) {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 text-sm font-medium text-foreground">📖 Chapters</div>
        <div className="rounded-md bg-muted/40 p-6 text-center text-xs text-muted-foreground">
          - Please select or click on subjects to view chapters -
        </div>
      </div>
    );
  }
  return (
    <ColumnList
      title="Chapters"
      items={subject.chapters.map((c) => {
        const score = Math.round(
          c.topics.reduce((a, t) => a + t.score, 0) / Math.max(1, c.topics.length),
        );
        const attempted = c.topics.filter((t) => t.score > 0).length;
        return {
          id: c.id,
          name: c.name,
          score,
          completion: Math.round((attempted / Math.max(1, c.topics.length)) * 100),
          active: c.id === chapterId,
        };
      })}
      onSelect={onSelect}
    />
  );
}

function TopicsColumn({ chapter }: { chapter: Chapter | null }) {
  if (!chapter) {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 text-sm font-medium text-foreground">📑 Topics</div>
        <div className="rounded-md bg-muted/40 p-6 text-center text-xs text-muted-foreground">
          - Please select or click on chapters to view topics -
        </div>
      </div>
    );
  }
  return (
    <ColumnList
      title="Topics"
      items={chapter.topics.map((t) => ({
        id: t.id,
        name: t.name,
        score: t.score,
        completion: t.score > 0 ? 100 : 0,
      }))}
      onSelect={() => {}}
    />
  );
}

function CommunicationSummaryCard() {
  const avg = Math.round(
    PRACTICE_COMM.reduce((a, m) => a + m.score, 0) / Math.max(1, PRACTICE_COMM.length),
  );
  const factors = PRACTICE_COMM.map((m) => m.label).join(", ");
  return (
    <Link
      to="/skill/practice/communication"
      className="group block rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="h-4 w-4 text-primary" />
            <span>Your Overall Communication Score</span>
          </div>
          <div className="mt-1 text-3xl font-bold text-foreground">{avg}%</div>
          <Progress value={avg} className="mt-3 h-2.5" />
          <div className="mt-2 text-[11px] text-muted-foreground">Avg of {factors}</div>
        </div>
        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

