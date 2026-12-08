import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Dumbbell, FileText, GraduationCap, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { scoreBand } from "@/components/academic/subject-shared";
import { MaterialsPanel } from "@/components/academic/study/materials-panel";
import { LessonPanel } from "@/components/academic/study/learn/lesson-panel";
import { PracticePanel } from "@/components/academic/study/practice-panel";
import { TutorPanel } from "@/components/academic/study/tutor-panel";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { useContentAccess } from "@/components/academic/access/content-access";


type ViewKey = "learn" | "materials" | "practice" | "tutor";
const VIEWS: ViewKey[] = ["learn", "materials", "practice", "tutor"];

export const Route = createFileRoute(
  "/academic/dashboard/$subjectId/study/$topicId",
)({
  validateSearch: (s: Record<string, unknown>): { view: ViewKey } => {
    const raw = typeof s.view === "string" ? s.view : "learn";
    return { view: (VIEWS as string[]).includes(raw) ? (raw as ViewKey) : "learn" };
  },
  component: TopicWorkspace,
});

function TopicWorkspace() {
  const { subjectId, topicId } = Route.useParams();
  const { view } = Route.useSearch();
  const detail = getAcademicSubjectDetail(subjectId);
  const { setDefaultContext } = useTutor();
  const access = useContentAccess(subjectId);

  const chapter = detail?.chapters.find((c) =>
    c.topics.some((t) => t.id === topicId),
  );
  const topic = chapter?.topics.find((t) => t.id === topicId);

  useEffect(() => {
    if (!detail || !chapter || !topic) return;
    setDefaultContext({
      subjectId,
      subjectName: detail.subject.name,
      chapterId: chapter.id,
      chapterName: chapter.name,
      topicId: topic.id,
      topicName: topic.name,
    });
    return () => {
      // Restore subject-only default when leaving the topic
      setDefaultContext({ subjectId, subjectName: detail.subject.name });
    };
  }, [subjectId, chapter?.id, chapter?.name, topic?.id, topic?.name, detail?.subject.name, setDefaultContext]);

  if (!detail) return null;


  if (!chapter || !topic) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Topic not found in this subject.
      </div>
    );
  }

  const gate = access.topic(topic.id);
  if (!gate.open) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <Lock className="mx-auto mb-3 h-6 w-6 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold">{topic.name} isn't open yet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {gate.reason ?? "This topic isn't available to your batch yet."}
        </p>
        <Link
          to="/academic/dashboard/$subjectId/study"
          params={{ subjectId }}
          className="mt-4 inline-flex items-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
        >
          Back to what's open
        </Link>
      </div>
    );
  }

  const topicLearning = detail.learningItems.filter(
    (l) => l.topicId === topic.id,
  );
  const generalLearning = detail.learningItems.filter(
    (l) => l.chapterId === chapter.id && !l.topicId,
  );
  const topicPractice = detail.practiceItems.filter(
    (p) => p.topicId === topic.id,
  );
  const b = scoreBand(topic.score);
  const pillText =
    topic.score >= 70
      ? "text-emerald-700"
      : topic.score >= 45
        ? "text-amber-700"
        : topic.score > 0
          ? "text-red-600"
          : "text-slate-700";

  return (
    <div className="space-y-4">
      {/* Topic strip */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary to-primary-glow p-5 text-primary-foreground shadow-lg">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <div className="text-[11px] text-primary-foreground/80">
            <Link
              to="/academic/dashboard/$subjectId/study"
              params={{ subjectId }}
              className="hover:text-primary-foreground hover:underline"
            >
              Study
            </Link>{" "}
            · {chapter.name}
          </div>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
            <h3 className="text-lg font-bold text-primary-foreground">{topic.name}</h3>
            <span
              className={cn(
                "shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold tabular-nums ring-1 ring-white/60 shadow-sm",
                pillText,
              )}
            >
              {topic.score > 0 ? `${topic.score}%` : b.label}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
            <Stat
              icon={<BookOpen className="h-3 w-3" />}
              label={`${topicLearning.length} learning item${topicLearning.length === 1 ? "" : "s"}`}
            />
            <Stat
              icon={<Dumbbell className="h-3 w-3" />}
              label={`${topicPractice.filter((p) => p.attemptedAt).length}/${topicPractice.length} practice sets`}
            />
          </div>
        </div>
      </div>

      {/* Segmented control */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-card p-1">
        <SegLink view="learn" current={view} icon={<GraduationCap className="h-3.5 w-3.5" />} label="Learn" />
        <SegLink view="materials" current={view} icon={<FileText className="h-3.5 w-3.5" />} label="Materials" />
        <SegLink view="practice" current={view} icon={<Dumbbell className="h-3.5 w-3.5" />} label="Practice" />
        <SegLink view="tutor" current={view} icon={<TutorIcon className="h-5 w-5" />} label="Tutor" />
      </div>

      {/* Content */}
      <div>
        {view === "learn" && (
          <LessonPanel
            subjectId={subjectId}
            subjectName={detail.subject.name}
            chapterId={chapter.id}
            chapterName={chapter.name}
            topicId={topic.id}
            topicName={topic.name}
            materialCount={topicLearning.length + generalLearning.length}
          />
        )}
        {view === "materials" && (
          <MaterialsPanel
            subjectId={subjectId}
            subjectName={detail.subject.name}
            chapterId={chapter.id}
            chapterName={chapter.name}
            topicId={topic.id}
            topicName={topic.name}
            topicItems={topicLearning}
            chapterGeneralItems={generalLearning}
          />
        )}
        {view === "practice" && (
          <PracticePanel
            subjectId={subjectId}
            subjectName={detail.subject.name}
            chapterId={chapter.id}
            chapterName={chapter.name}
            topicId={topic.id}
            topicName={topic.name}
            items={topicPractice}
          />
        )}
        {view === "tutor" && (
          <TutorPanel
            subjectId={subjectId}
            subjectName={detail.subject.name}
            chapterId={chapter.id}
            chapterName={chapter.name}
            topicId={topic.id}
            topicName={topic.name}
          />
        )}
      </div>
    </div>
  );
}

function SegLink({
  view,
  current,
  icon,
  label,
}: {
  view: ViewKey;
  current: string;
  icon: React.ReactNode;
  label: string;
}) {
  const active = view === current;
  return (
    <Link
      from={Route.fullPath}
      search={{ view }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {label}
    </Link>
  );
}

function Stat({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-2 py-0.5 font-medium text-primary-foreground backdrop-blur-sm">
      {icon}
      {label}
    </span>
  );
}
