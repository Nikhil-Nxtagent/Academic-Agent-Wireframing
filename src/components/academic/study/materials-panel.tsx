import { useMemo, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Presentation,
  Video,
  Youtube,
} from "lucide-react";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";

import { cn } from "@/lib/utils";
import type {
  LearningItem,
  LearningResourceType,
} from "@/components/academic/subject-detail";
import { useTutor } from "@/components/academic/tutor/tutor-provider";
import { MaterialViewer } from "./material-viewer";

const TYPE_META: Record<
  LearningResourceType,
  { Icon: typeof FileText; label: string }
> = {
  pdf: { Icon: FileText, label: "PDF" },
  youtube: { Icon: Youtube, label: "YouTube" },
  video: { Icon: Video, label: "Video" },
  ppt: { Icon: Presentation, label: "Slides" },
  image: { Icon: ImageIcon, label: "Image" },
};

type Props = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  topicItems: LearningItem[];
  chapterGeneralItems: LearningItem[];
};

type ViewerState = { item: LearningItem; autoOpenTutor: boolean } | null;

export function MaterialsPanel({
  subjectId,
  subjectName,
  chapterId,
  chapterName,
  topicId,
  topicName,
  topicItems,
  chapterGeneralItems,
}: Props) {
  const { open, learningSignal } = useTutor();
  const [viewer, setViewer] = useState<ViewerState>(null);

  const openViewer = (item: LearningItem, autoOpenTutor: boolean) => {
    setViewer({ item, autoOpenTutor });
    learningSignal({
      subjectId,
      subjectName,
      chapterId,
      chapterName,
      topicId,
      topicName,
    });
  };

  const chapterWideIds = useMemo(
    () => new Set(chapterGeneralItems.map((i) => i.id)),
    [chapterGeneralItems],
  );
  const allItems = useMemo(
    () => [...topicItems, ...chapterGeneralItems],
    [topicItems, chapterGeneralItems],
  );

  return (
    <>
      <div className="space-y-4">
        {allItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
            <div className="text-sm font-medium text-foreground">
              No material for this topic yet
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Ask the AI Tutor to explain it or walk you through the fundamentals.
            </p>
            <button
              type="button"
              onClick={() =>
                open({
                  mode: "learn",
                  context: {
                    subjectId,
                    subjectName,
                    chapterId,
                    chapterName,
                    topicId,
                    topicName,
                  },
                })
              }
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
            >
              <TutorIcon className="h-5 w-5" />
              Ask Tutor to explain
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Learning materials
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Topic-specific documents plus chapter-wide overview.
                </div>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {allItems.length} item{allItems.length === 1 ? "" : "s"}
              </span>
            </div>

            <ul className="grid gap-3 sm:grid-cols-2">
              {allItems.map((item) => {
                const meta = TYPE_META[item.type];
                const chapterWide = chapterWideIds.has(item.id);
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3 transition-all hover:border-primary/30 hover:shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <meta.Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-foreground">
                          {item.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                          <span className="rounded-full bg-muted px-1.5 py-0.5 font-medium uppercase tracking-wider">
                            {meta.label}
                          </span>
                          {chapterWide && (
                            <span className="rounded-full bg-indigo-500/10 px-1.5 py-0.5 font-medium text-indigo-600">
                              Chapter-wide
                            </span>
                          )}
                          {item.durationMin && (
                            <span>{item.durationMin} min</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openViewer(item, false)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => openViewer(item, true)}
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10",
                        )}
                      >
                        <TutorIcon className="h-5 w-5" />
                        Ask tutor
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <MaterialViewer
        item={viewer?.item ?? null}
        autoOpenTutor={viewer?.autoOpenTutor}
        subjectId={subjectId}
        subjectName={subjectName}
        topicName={topicName}
        siblings={allItems}
        onClose={() => setViewer(null)}
        onPickMaterial={(item) => setViewer({ item, autoOpenTutor: true })}
      />
    </>
  );
}
