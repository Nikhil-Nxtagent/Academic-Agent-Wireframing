import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, Outlet, useChildMatches } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  Lock,
  Play,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  getAcademicSubjectDetail,
  type AcademicChapter,
  type AcademicTopic,
  type PracticeItem,
  type PracticeDifficulty,
} from "@/components/academic/subject-detail";
import { ScoreChip, scoreBand } from "@/components/academic/subject-shared";
import { useContentAccess } from "@/components/academic/access/content-access";

export const Route = createFileRoute("/academic/dashboard/$subjectId/practice")({
  validateSearch: (s: Record<string, unknown>): { focus?: string } => ({
    focus: typeof s.focus === "string" ? s.focus : undefined,
  }),
  component: PracticeTab,
});

function PracticeTab() {
  const childMatches = useChildMatches();
  if (childMatches.length > 0) return <Outlet />;
  return <PracticeList />;
}

function PracticeList() {
  const { subjectId } = Route.useParams();

  const { focus } = Route.useSearch();
  const detail = getAcademicSubjectDetail(subjectId);

  const focusItem = focus
    ? detail?.practiceItems.find((p) => p.id === focus)
    : undefined;

  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(
    () => {
      if (focusItem) return { [focusItem.chapterId]: true };
      return detail?.chapters[0] ? { [detail.chapters[0].id]: true } : {};
    },
  );
  const [openTopics, setOpenTopics] = useState<Record<string, boolean>>(
    () => (focusItem ? { [focusItem.topicId]: true } : {}),
  );

  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`practice-${focus}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    return () => clearTimeout(t);
  }, [focus]);


  const allOpen = useMemo(() => {
    if (!detail) return false;
    return (
      detail.chapters.every((c) => openChapters[c.id]) &&
      detail.chapters
        .flatMap((c) => c.topics)
        .every((t) => openTopics[t.id])
    );
  }, [detail, openChapters, openTopics]);

  if (!detail) return null;

  const coverage =
    detail.totalTopics > 0
      ? Math.round((detail.attemptedTopics / detail.totalTopics) * 100)
      : 0;

  const toggleAll = () => {
    if (allOpen) {
      setOpenChapters({});
      setOpenTopics({});
    } else {
      const c: Record<string, boolean> = {};
      const t: Record<string, boolean> = {};
      detail.chapters.forEach((ch) => {
        c[ch.id] = true;
        ch.topics.forEach((tp) => (t[tp.id] = true));
      });
      setOpenChapters(c);
      setOpenTopics(t);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Practice</h2>
        <p className="text-xs text-muted-foreground">
          Browse chapters, dive into topics, and pick a practice set to begin.
        </p>
      </div>

      {/* Overview KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Topics practiced"
          value={`${detail.attemptedTopics}/${detail.totalTopics}`}
        />
        <Kpi label="Avg score" value={detail.avgScore ? `${detail.avgScore}%` : "—"} />
        <Kpi label="Practice tests" value={detail.practiceItems.length} />
        <Kpi label="Coverage" value={`${coverage}%`} />
      </div>

      {/* Chapter list */}
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h3 className="text-sm font-semibold text-foreground">Chapters</h3>
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-primary transition-opacity hover:opacity-80"
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>

        <div className="space-y-3">
          {detail.chapters.map((c) => (
            <ChapterBlock
              key={c.id}
              subjectId={subjectId}
              chapter={c}
              practice={detail.practiceItems.filter((p) => p.chapterId === c.id)}
              open={!!openChapters[c.id]}
              onToggle={() =>
                setOpenChapters((s) => ({ ...s, [c.id]: !s[c.id] }))
              }
              openTopics={openTopics}
              onToggleTopic={(tid) =>
                setOpenTopics((s) => ({ ...s, [tid]: !s[tid] }))
              }
              focusId={focus}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function ChapterBlock({
  subjectId,
  chapter,
  practice,
  open,
  onToggle,
  openTopics,
  onToggleTopic,
  focusId,
}: {
  subjectId: string;
  chapter: AcademicChapter;
  practice: PracticeItem[];
  open: boolean;
  onToggle: () => void;
  openTopics: Record<string, boolean>;
  onToggleTopic: (topicId: string) => void;
  focusId?: string;
}) {
  const access = useContentAccess(subjectId);
  const coverage =
    chapter.total > 0 ? Math.round((chapter.attempted / chapter.total) * 100) : 0;
  const setCount = practice.length;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40"
      >
        <div className="mt-0.5 text-muted-foreground">
          <ChevronRight
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              open && "rotate-90",
            )}
          />
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">
                {chapter.name}
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                {chapter.description}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium">
                <Layers className="h-3 w-3" />
                {chapter.topics.length} topics
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium">
                <Target className="h-3 w-3" />
                {setCount} sets
              </span>
              {chapter.avgScore > 0 && <ScoreChip score={chapter.avgScore} />}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${coverage}%` }}
              />
            </div>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {chapter.attempted}/{chapter.total} practiced
            </span>
          </div>
        </div>
      </button>

      {open && (
        <div className="border-t border-border/60 bg-background/40 p-3 space-y-2">
          {chapter.topics.length === 0 ? (
            <div className="text-xs text-muted-foreground px-1 py-2">
              No topics in this chapter.
            </div>
          ) : (
            chapter.topics.map((t) => {
              const gate = access.topic(t.id);
              if (!gate.open) {
                return (
                  <div
                    key={t.id}
                    title={gate.reason}
                    className="flex items-center gap-2 rounded-lg border border-dashed border-border/60 px-3 py-2 text-xs text-muted-foreground"
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{t.name}</span>
                    <span className="shrink-0">{gate.reason}</span>
                  </div>
                );
              }
              return (
              <TopicRow
                key={t.id}
                topic={t}
                items={practice.filter((p) => p.topicId === t.id)}
                open={!!openTopics[t.id]}
                onToggle={() => onToggleTopic(t.id)}
                focusId={focusId}
              />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function TopicRow({
  topic,
  items,
  open,
  onToggle,
  focusId,
}: {
  topic: AcademicTopic;
  items: PracticeItem[];
  open: boolean;
  onToggle: () => void;
  focusId?: string;
}) {
  const b = scoreBand(topic.score);
  return (
    <div className="rounded-lg border border-border/60 bg-card">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
      >
        <div className="text-muted-foreground">
          {open ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">
            {topic.name}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {items.length} practice set{items.length === 1 ? "" : "s"}
            {topic.score > 0 ? ` · last ${topic.score}%` : " · not attempted"}
          </div>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
            b.cls,
          )}
        >
          {topic.score > 0 ? `${topic.score}%` : b.label}
        </span>
      </button>

      {open && (
        <div className="border-t border-border/60 p-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p) => (
            <PracticeCard key={p.id} item={p} highlight={p.id === focusId} />
          ))}
        </div>
      )}
    </div>
  );
}

function PracticeCard({ item, highlight }: { item: PracticeItem; highlight?: boolean }) {
  const { subjectId } = Route.useParams();
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!highlight) return;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 2400);
    return () => clearTimeout(t);
  }, [highlight]);
  return (
    <div
      id={`practice-${item.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-background p-4 transition-all hover:shadow-sm",
        pulse && "ring-2 ring-primary ring-offset-2 ring-offset-background animate-pulse",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">
            Practice set {item.setIndex}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span>{item.questionCount} questions</span>
            <DifficultyChip difficulty={item.difficulty} />
          </div>
        </div>
        <ScoreChip score={item.lastScore} />
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          {item.attemptedAt ? `Last attempt: ${item.attemptedAt}` : "Not attempted"}
        </span>
        <div className="flex items-center gap-2">
          {item.attemptedAt && (
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link
                to="/academic/dashboard/$subjectId/practice/$practiceId/result"
                params={{ subjectId, practiceId: item.id }}
              >
                <FileText className="h-3.5 w-3.5" />
                View report
              </Link>
            </Button>
          )}
          <Button asChild size="sm" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId/practice/$practiceId/take"
              params={{ subjectId, practiceId: item.id }}
            >
              <Play className="h-3.5 w-3.5" />
              {item.attemptedAt ? "Retry" : "Start"}
            </Link>
          </Button>
        </div>

      </div>
    </div>
  );
}

function DifficultyChip({ difficulty }: { difficulty: PracticeDifficulty }) {
  const cls =
    difficulty === "Easy"
      ? "text-emerald-700 bg-emerald-500/10"
      : difficulty === "Hard"
        ? "text-destructive bg-destructive/10"
        : "text-amber-700 bg-amber-500/10";
  return (
    <span className={cn("rounded-full px-2 py-0.5 font-medium", cls)}>
      {difficulty}
    </span>
  );
}

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}
