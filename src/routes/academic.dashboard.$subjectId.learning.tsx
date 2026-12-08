import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Presentation,
  Sparkles,
  Video,
  Youtube,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getAcademicSubjectDetail,
  type LearningItem,
  type LearningResourceType,
} from "@/components/academic/subject-detail";
import { useTutor } from "@/components/academic/tutor/tutor-provider";

export const Route = createFileRoute("/academic/dashboard/$subjectId/learning")({
  component: LearningTab,
});

const TYPE_META: Record<
  LearningResourceType,
  { Icon: typeof FileText; label: string; cls: string }
> = {
  pdf: { Icon: FileText, label: "PDF", cls: "text-rose-700 bg-rose-500/10" },
  youtube: { Icon: Youtube, label: "YouTube", cls: "text-red-700 bg-red-500/10" },
  video: { Icon: Video, label: "Video", cls: "text-indigo-700 bg-indigo-500/10" },
  ppt: { Icon: Presentation, label: "Slides", cls: "text-amber-700 bg-amber-500/10" },
  image: { Icon: ImageIcon, label: "Image", cls: "text-emerald-700 bg-emerald-500/10" },
};

function LearningTab() {
  const { subjectId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  if (!detail) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Learning</h2>
        <p className="text-xs text-muted-foreground">
          Chapter and topic-level learning content — PDFs, slides, videos and more.
        </p>
      </div>

      <div className="space-y-3">
        {detail.chapters.map((c) => {
          const items = detail.learningItems.filter((l) => l.chapterId === c.id);
          // Group by topic; items without topicId go to "General"
          const generalItems = items.filter((l) => !l.topicId);
          const topicGroups = c.topics
            .map((t) => ({
              topic: t,
              items: items.filter((l) => l.topicId === t.id),
            }))
            .filter((g) => g.items.length > 0);

          return (
            <ChapterAccordion
              key={c.id}
              subjectId={subjectId}
              subjectName={detail.subject.name}
              chapterId={c.id}
              name={c.name}
              description={c.description}
              count={items.length}
            >
              {items.length === 0 ? (
                <div className="text-xs text-muted-foreground">
                  No learning content yet.
                </div>
              ) : (
                <div className="space-y-5">
                  {generalItems.length > 0 && (
                    <ResourceGroup label="General" items={generalItems} />
                  )}
                  {topicGroups.map((g) => (
                    <ResourceGroup
                      key={g.topic.id}
                      label={g.topic.name}
                      items={g.items}
                    />
                  ))}
                </div>
              )}
            </ChapterAccordion>
          );
        })}
      </div>
    </div>
  );
}

function ResourceGroup({
  label,
  items,
}: {
  label: string;
  items: LearningItem[];
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          {items.length}
        </span>
      </div>
      <div className="space-y-2">
        {items.map((l) => {
          const meta = TYPE_META[l.type];
          return (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-lg border border-border/60 bg-background/40 p-3 transition-colors hover:border-primary/50 hover:bg-background"
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  meta.cls,
                )}
              >
                <meta.Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {l.title}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {meta.label}
                  {l.durationMin ? ` · ${l.durationMin} min` : ""}
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

function ChapterAccordion({
  subjectId,
  subjectName,
  chapterId,
  name,
  description,
  count,
  children,
}: {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  name: string;
  description: string;
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { open: openTutor } = useTutor();
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-start gap-3 p-4">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-start gap-3 text-left"
        >
          <div className="mt-0.5 text-muted-foreground">
            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground">{name}</div>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              {description}
            </p>
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {count} item{count === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={() =>
              openTutor({
                mode: "learn",
                context: { subjectId, subjectName, chapterId, chapterName: name },
              })
            }
            className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
          >
            <Sparkles className="h-3 w-3" />
            Ask Tutor
          </button>
        </div>
      </div>
      {open && <div className="border-t border-border/60 px-4 py-3">{children}</div>}
    </div>
  );
}

