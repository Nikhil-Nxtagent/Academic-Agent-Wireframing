import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Clock,
  FileText,
  Layers,
  ListChecks,
  Play,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  getAcademicSubjectDetail,
  type AcademicSubjectDetail,
  type PracticeDifficulty,
  type PracticeItem,
} from "@/components/academic/subject-detail";
import { ScoreChip } from "@/components/academic/subject-shared";

type Difficulty = PracticeDifficulty | "Mixed-all";
type TimeChoice = "untimed" | "10" | "20" | "30" | "45";
type BtlLevel =
  | "Remember"
  | "Understand"
  | "Apply"
  | "Analyze"
  | "Evaluate"
  | "Create";
const BTL_LEVELS: BtlLevel[] = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];

type DifficultyChoice = "Easy" | "Mixed" | "Hard" | "Mixed-all";

type SearchParams = {
  btl?: BtlLevel;
  chapterId?: string;
  topics?: string[];
  difficulty?: DifficultyChoice;
  autostart?: boolean;
  source?: string;
};

const DIFFICULTY_VALUES: DifficultyChoice[] = [
  "Easy",
  "Mixed",
  "Hard",
  "Mixed-all",
];

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/custom-practice",
)({
  validateSearch: (search: Record<string, unknown>): SearchParams => {
    const btl = search.btl;
    const chapterId = search.chapterId;
    const autostart = search.autostart;
    const source = search.source;
    const topicsRaw = search.topics;
    const difficulty = search.difficulty;
    return {
      btl:
        typeof btl === "string" && (BTL_LEVELS as string[]).includes(btl)
          ? (btl as BtlLevel)
          : undefined,
      chapterId: typeof chapterId === "string" ? chapterId : undefined,
      topics: Array.isArray(topicsRaw)
        ? topicsRaw.filter((t): t is string => typeof t === "string")
        : typeof topicsRaw === "string"
          ? topicsRaw
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
          : undefined,
      difficulty:
        typeof difficulty === "string" &&
        (DIFFICULTY_VALUES as string[]).includes(difficulty)
          ? (difficulty as DifficultyChoice)
          : undefined,
      autostart: autostart === true || autostart === "true",
      source: typeof source === "string" ? source : undefined,
    };
  },
  component: CustomPracticePage,
});

function CustomPracticePage() {
  const { subjectId } = Route.useParams();
  const search = Route.useSearch();
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild size="sm" variant="ghost" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId"
              params={{ subjectId }}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-primary" />
              <h1 className="text-xl font-bold text-foreground">
                Custom Practice
              </h1>
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {detail.subject.name} — design a practice test that fits your goal
              today.
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="create" className="w-full">
        <TabsList>
          <TabsTrigger value="create" className="gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Create a test
          </TabsTrigger>
          <TabsTrigger value="past" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" /> Past tests
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="mt-5">
          <CreateTestTab subjectId={subjectId} detail={detail} initial={search} />
        </TabsContent>

        <TabsContent value="past" className="mt-5">
          <PastTestsTab subjectId={subjectId} items={detail.practiceItems} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CreateTestTab({
  subjectId,
  detail,
  initial,
}: {
  subjectId: string;
  detail: AcademicSubjectDetail;
  initial: SearchParams;
}) {
  const chapters = detail.chapters;
  const initialChapterMatch = initial.chapterId
    ? chapters.find((c) => c.id === initial.chapterId)
    : undefined;
  const initialTopicChapters = useMemo(() => {
    if (!initial.topics || initial.topics.length === 0) return null;
    const ids = new Set(initial.topics);
    return chapters.filter((c) => c.topics.some((t) => ids.has(t.id)));
  }, [chapters, initial.topics]);
  const [selectedChapters, setSelectedChapters] = useState<string[]>(
    initialChapterMatch
      ? [initialChapterMatch.id]
      : initialTopicChapters
        ? initialTopicChapters.map((c) => c.id)
        : chapters.map((c) => c.id),
  );
  const availableTopics = useMemo(
    () =>
      chapters
        .filter((c) => selectedChapters.includes(c.id))
        .flatMap((c) =>
          c.topics.map((t) => ({ ...t, chapterName: c.name })),
        ),
    [chapters, selectedChapters],
  );
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    initial.topics ?? [],
  );
  const [difficulty, setDifficulty] = useState<Difficulty>(
    initial.difficulty ?? "Mixed-all",
  );
  const [count, setCount] = useState(
    initial.btl || initial.source === "weak-topic" ? 10 : 15,
  );
  const [time, setTime] = useState<TimeChoice>("20");
  const [btl, setBtl] = useState<BtlLevel[]>(
    initial.btl ? [initial.btl] : [...BTL_LEVELS],
  );
  const [focusWeak, setFocusWeak] = useState(true);
  const startBtnRef = useRef<HTMLAnchorElement | null>(null);
  const [pulseStart, setPulseStart] = useState(false);
  const showAutostartBanner = Boolean(initial.autostart && initial.btl);
  const showTutorBanner =
    initial.source === "tutor" && !showAutostartBanner;
  const showWeakBanner =
    initial.source === "weak-topic" && !showAutostartBanner;
  const weakTopicName = showWeakBanner
    ? chapters
        .flatMap((c) => c.topics)
        .find((t) => initial.topics?.includes(t.id))?.name
    : undefined;
  const guideStart = showAutostartBanner || showWeakBanner;

  useEffect(() => {
    if (!guideStart) return;
    setPulseStart(true);
    const t1 = window.setTimeout(() => {
      startBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    const t2 = window.setTimeout(() => setPulseStart(false), 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [guideStart]);

  const toggleChapter = (id: string) =>
    setSelectedChapters((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  const toggleTopic = (id: string) =>
    setSelectedTopics((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  const toggleBtl = (t: BtlLevel) =>
    setBtl((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
  const allBtl = btl.length === BTL_LEVELS.length;

  const allChapters = selectedChapters.length === chapters.length;

  const summary = `${count} questions · ${difficulty === "Mixed-all" ? "Mixed" : difficulty} · ${time === "untimed" ? "Untimed" : `${time} min`}`;

  const startItem =
    (selectedTopics.length
      ? detail.practiceItems.find((p) => selectedTopics.includes(p.topicId))
      : undefined) ?? detail.practiceItems[0];
  const firstPracticeId = startItem?.id;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        {showAutostartBanner && (
          <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">
                Ready to practice — {initial.btl}-tier
                {initialChapterMatch ? ` on ${initialChapterMatch.name}` : ""}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your AI Tutor pre-filled this test to target this Bloom level. Review the settings on the right, then hit Start test.
              </p>
            </div>
          </div>
        )}
        {showWeakBanner && (
          <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">
                Fixing your weak topic{weakTopicName ? ` — ${weakTopicName}` : ""}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Everything below is pre-selected for this topic from your improvement plan. Just hit Start test.
              </p>
            </div>
          </div>
        )}
        {showTutorBanner && (
          <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">
                Set up by AI Tutor
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                These settings were drafted from your recent activity. Tune anything and hit Start test.
              </p>
            </div>
          </div>
        )}
        {/* Chapters */}
        <SectionCard
          icon={<Layers className="h-4 w-4" />}
          title="Chapters"
          hint={`${selectedChapters.length}/${chapters.length} selected`}
          action={
            <button
              type="button"
              onClick={() =>
                setSelectedChapters(
                  allChapters ? [] : chapters.map((c) => c.id),
                )
              }
              className="text-xs font-medium text-primary hover:underline"
            >
              {allChapters ? "Clear all" : "Select all"}
            </button>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {chapters.map((c) => (
              <label
                key={c.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-background p-3 hover:border-primary/40"
              >
                <Checkbox
                  checked={selectedChapters.includes(c.id)}
                  onCheckedChange={() => toggleChapter(c.id)}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">
                    {c.name}
                  </div>
                  <div className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                    {c.topics.length} topics
                    {c.avgScore > 0 ? ` · avg ${c.avgScore}%` : ""}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </SectionCard>

        {/* Topics */}
        <SectionCard
          icon={<Target className="h-4 w-4" />}
          title="Topics"
          hint={
            selectedTopics.length === 0
              ? "All topics in selected chapters"
              : `${selectedTopics.length} selected`
          }
          action={
            selectedTopics.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedTopics([])}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset to all
              </button>
            ) : null
          }
        >
          {availableTopics.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Pick at least one chapter to choose topics.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {availableTopics.map((t) => {
                const active = selectedTopics.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTopic(t.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:border-primary/40",
                    )}
                  >
                    {t.name}
                  </button>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* Difficulty */}
        <SectionCard
          icon={<Sparkles className="h-4 w-4" />}
          title="Difficulty"
        >
          <Segmented
            value={difficulty}
            onChange={(v) => setDifficulty(v as Difficulty)}
            options={[
              { value: "Easy", label: "Easy" },
              { value: "Mixed", label: "Medium" },
              { value: "Hard", label: "Hard" },
              { value: "Mixed-all", label: "Mixed" },
            ]}
          />
        </SectionCard>

        {/* Question count */}
        <SectionCard
          icon={<ListChecks className="h-4 w-4" />}
          title="Question count"
          hint={`${count} questions`}
        >
          <Slider
            min={5}
            max={50}
            step={5}
            value={[count]}
            onValueChange={(v) => setCount(v[0] ?? 15)}
          />
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>5</span>
            <span>50</span>
          </div>
        </SectionCard>

        {/* Time limit */}
        <SectionCard icon={<Clock className="h-4 w-4" />} title="Time limit">
          <Segmented
            value={time}
            onChange={(v) => setTime(v as TimeChoice)}
            options={[
              { value: "untimed", label: "Untimed" },
              { value: "10", label: "10 min" },
              { value: "20", label: "20 min" },
              { value: "30", label: "30 min" },
              { value: "45", label: "45 min" },
            ]}
          />
        </SectionCard>

        {/* Bloom's levels (BTL) */}
        <SectionCard
          icon={<Layers className="h-4 w-4" />}
          title="Bloom's levels (BTL)"
          hint={`${btl.length}/${BTL_LEVELS.length} selected`}
          action={
            <button
              type="button"
              onClick={() => setBtl(allBtl ? [] : [...BTL_LEVELS])}
              className="text-xs font-medium text-primary hover:underline"
            >
              {allBtl ? "Clear all" : "Select all"}
            </button>
          }
        >
          <div className="flex flex-wrap gap-1.5">
            {BTL_LEVELS.map((level, i) => {
              const active = btl.includes(level);
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => toggleBtl(level)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:border-primary/40",
                  )}
                >
                  L{i + 1} · {level}
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Focus */}
        <SectionCard icon={<Target className="h-4 w-4" />} title="Focus mode">
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-border bg-background p-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Prioritize weak topics
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                Draw more questions from topics scoring under 45%.
              </div>
            </div>
            <Switch checked={focusWeak} onCheckedChange={setFocusWeak} />
          </label>
        </SectionCard>
      </div>

      {/* Sticky summary */}
      <aside className="lg:sticky lg:top-6 lg:h-fit">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Your test
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {count} questions
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{summary}</div>

          <div className="mt-4 space-y-1.5 text-xs">
            <SummaryRow
              label="Chapters"
              value={`${selectedChapters.length}/${chapters.length}`}
            />
            <SummaryRow
              label="Topics"
              value={
                selectedTopics.length === 0
                  ? "All in scope"
                  : `${selectedTopics.length} picked`
              }
            />
            <SummaryRow
              label="BTL levels"
              value={btl.length === 0 ? "—" : `${btl.length}/${BTL_LEVELS.length}`}
            />
            <SummaryRow
              label="Focus weak"
              value={focusWeak ? "On" : "Off"}
            />
          </div>

          {firstPracticeId ? (
            <Button
              asChild
              className={cn(
                "mt-5 w-full gap-1.5 transition-shadow",
                pulseStart &&
                  "ring-4 ring-primary/40 animate-pulse shadow-lg shadow-primary/30",
              )}
            >
              <Link
                ref={startBtnRef}
                to="/academic/dashboard/$subjectId/practice/$practiceId/take"

                params={{ subjectId, practiceId: firstPracticeId }}
              >
                <Play className="h-4 w-4" />
                Start test
              </Link>
            </Button>
          ) : (
            <Button className="mt-5 w-full gap-1.5" disabled>
              <Play className="h-4 w-4" />
              Start test
            </Button>
          )}
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            Test opens in the practice runner.
          </p>
        </div>
      </aside>
    </div>
  );
}

function PastTestsTab({
  subjectId,
  items,
}: {
  subjectId: string;
  items: PracticeItem[];
}) {
  const past = items
    .filter((p) => p.attemptedAt)
    .slice()
    .sort((a, b) => (a.attemptedAt! < b.attemptedAt! ? 1 : -1));

  if (past.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center">
        <div className="text-sm font-medium text-foreground">
          No past custom practice tests yet
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Create one from the other tab to see it here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {past.map((p) => (
        <PastTestCard key={p.id} item={p} subjectId={subjectId} />
      ))}
    </div>
  );
}

function PastTestCard({
  item,
  subjectId,
}: {
  item: PracticeItem;
  subjectId: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">
            {item.topicName} · Set {item.setIndex}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {item.chapterName}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>{item.questionCount} questions</span>
            <DifficultyChip difficulty={item.difficulty} />
          </div>
        </div>
        <ScoreChip score={item.lastScore} />
      </div>
      <div className="flex items-center justify-between border-t border-border/60 pt-2">
        <span className="text-[11px] text-muted-foreground">
          {item.attemptedAt ? `Attempted ${item.attemptedAt}` : "Not attempted"}
        </span>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="secondary" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId/practice/$practiceId/result"
              params={{ subjectId, practiceId: item.id }}
            >
              <FileText className="h-3.5 w-3.5" />
              View report
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <Link
              to="/academic/dashboard/$subjectId/practice/$practiceId/take"

              params={{ subjectId, practiceId: item.id }}
            >
              <Play className="h-3.5 w-3.5" />
              Retake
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

function SectionCard({
  icon,
  title,
  hint,
  action,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary">
            {icon}
          </span>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {hint && (
            <span className="text-[11px] text-muted-foreground">· {hint}</span>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            value === o.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}
