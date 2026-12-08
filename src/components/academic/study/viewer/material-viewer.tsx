import { useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Highlighter,
  PanelRightClose,
  PanelRightOpen,
  Trash2,
  X,
} from "lucide-react";
import { TutorIcon } from "@/components/academic/tutor/tutor-icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LearningItem } from "@/components/academic/subject-detail";
import { MATERIAL_TYPE_META as TYPE_META } from "../material-meta";
import type { TutorContext } from "@/components/academic/tutor/mock-tutor";
import { DocPane } from "./doc-pane";
import { VideoPane } from "./video-pane";
import { TutorRail } from "./tutor-rail";
import { useHighlights } from "./highlights";
import { formatTime } from "./format";

type Props = {
  item: LearningItem | null;
  subjectId: string;
  subjectName: string;
  topicName?: string;
  autoOpenTutor?: boolean;
  /** Other materials in the same topic, shown in the left strip. */
  siblings?: LearningItem[];
  onClose: () => void;
  onPickMaterial?: (item: LearningItem) => void;
};

export function MaterialViewer({
  item,
  subjectId,
  subjectName,
  topicName,
  autoOpenTutor,
  siblings,
  onClose,
  onPickMaterial,
}: Props) {
  const [railOpen, setRailOpen] = useState(true);
  const [selection, setSelection] = useState<string | null>(null);
  const [timestamp, setTimestamp] = useState<number | undefined>(undefined);
  const [region, setRegion] = useState<string | null>(null);
  const [page, setPage] = useState<number | undefined>(undefined);
  const [inject, setInject] = useState<{ text: string; nonce: number } | undefined>();
  const [notesOpen, setNotesOpen] = useState(false);
  const [jump, setJump] = useState<{ page: number; nonce: number } | null>(null);

  const materialId = item?.id ?? "none";
  const highlights = useHighlights(materialId);

  useEffect(() => {
    setRailOpen(autoOpenTutor ?? true);
    setSelection(null);
    setTimestamp(undefined);
    setRegion(null);
    setPage(undefined);
    setNotesOpen(false);
  }, [item?.id, autoOpenTutor]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if (e.key === "Escape") onClose();
      if (!typing && (e.key === "t" || e.key === "T")) setRailOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  const others = useMemo(
    () => (siblings ?? []).filter((s) => s.id !== item?.id),
    [siblings, item?.id],
  );

  if (!item) return null;
  const meta = TYPE_META[item.type];
  const isVideo = item.type === "youtube" || item.type === "video";

  const tutorCtx: TutorContext = {
    subjectId,
    subjectName,
    chapterId: item.chapterId,
    chapterName: item.chapterName,
    topicId: item.topicId,
    topicName: item.topicName ?? topicName,
    materialId: item.id,
    materialTitle: item.title,
    materialType: item.type,
    selection: selection ?? undefined,
    timestamp,
    region: region ?? undefined,
    page,
  };

  function askAbout(text: string, explain?: boolean) {
    setSelection(text);
    setRailOpen(true);
    if (explain) {
      setInject({
        text: `Explain this in the simplest way possible: "${text}"`,
        nonce: Date.now(),
      });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Slim top bar */}
      <div className="flex items-center gap-2.5 border-b border-border/70 bg-background/95 px-3 py-2 backdrop-blur">
        <Button
          size="icon"
          variant="ghost"
          onClick={onClose}
          className="h-8 w-8 shrink-0 rounded-lg"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </Button>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            meta.cls,
          )}
        >
          <meta.Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold leading-tight text-foreground">
            {item.title}
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {meta.label}
            {item.chapterName ? ` · ${item.chapterName}` : ""}
            {item.topicName ? ` · ${item.topicName}` : ""}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
          className={cn(
            "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:inline-flex",
            notesOpen
              ? "border-amber-400 bg-amber-50 text-amber-800"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          <Highlighter className="h-3.5 w-3.5" />
          Highlights
          {highlights.items.length > 0 && (
            <span className="rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-700">
              {highlights.items.length}
            </span>
          )}
        </button>

        {item.url && item.url !== "#" && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:border-primary/50 hover:text-primary sm:inline-flex"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open original
          </a>
        )}
        <Button
          size="sm"
          variant={railOpen ? "outline" : "default"}
          onClick={() => setRailOpen((v) => !v)}
          className="h-8 gap-1.5 rounded-lg"
        >
          {railOpen ? (
            <>
              <PanelRightClose className="h-4 w-4" />
              Hide tutor
            </>
          ) : (
            <>
              <TutorIcon className="h-5 w-5" />
              Ask Tutor
            </>
          )}
        </Button>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1">
        {/* Left strip: other materials in this topic */}
        {others.length > 0 && (
          <aside className="hidden w-56 shrink-0 flex-col border-r border-border/70 bg-muted/20 lg:flex">
            <div className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              In this topic
            </div>
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
              {[item, ...others].map((m) => {
                const mm = TYPE_META[m.type];
                const active = m.id === item.id;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => !active && onPickMaterial?.(m)}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors",
                        active
                          ? "bg-background shadow-sm ring-1 ring-primary/30"
                          : "hover:bg-background/70",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                          mm.cls,
                        )}
                      >
                        <mm.Icon className="h-3 w-3" />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-[11.5px] font-medium text-foreground">
                          {m.title}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {mm.label}
                          {m.durationMin ? ` · ${m.durationMin} min` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        {/* Main pane */}
        <div className="flex min-w-0 flex-1 flex-col">
          {isVideo ? (
            <VideoPane
              item={item}
              onSelection={(p, explain) => {
                setTimestamp(p.t);
                askAbout(p.text, explain);
              }}
              onAttachTimestamp={(t) => setTimestamp(t)}
              onSaveNote={(text, t) => {
                highlights.add({ text, t });
                setNotesOpen(true);
              }}
            />
          ) : (
            <DocPane
              item={item}
              highlights={highlights.items}
              jump={jump}
              onSelection={(p, explain) => {
                setPage(p.page);
                askAbout(p.text, explain);
              }}
              onRegion={(label, p) => {
                setRegion(label);
                setPage(p);
                setRailOpen(true);
              }}
              onSaveNote={(text, p, rects) => {
                highlights.add({ text, page: p, rects });
                setNotesOpen(true);
              }}
            />
          )}
        </div>

        {/* Highlights panel */}
        {notesOpen && (
          <aside className="hidden w-64 shrink-0 flex-col border-l border-border/70 bg-background md:flex">
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Your highlights
              </div>
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Close highlights"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {highlights.items.length === 0 ? (
              <p className="p-3 text-[11.5px] text-muted-foreground">
                Select text and choose “Save as note” to keep it here.
              </p>
            ) : (
              <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {highlights.items.map((h) => (
                  <li
                    key={h.id}
                    className="group rounded-lg border border-amber-200 bg-amber-50/60 p-2"
                  >
                    <div className="flex items-start gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          typeof h.page === "number" &&
                          setJump({ page: h.page, nonce: Date.now() })
                        }
                        className="flex-1 text-left text-[11.5px] leading-snug text-foreground hover:underline"
                      >
                        {h.text}
                      </button>
                      <button
                        type="button"
                        onClick={() => highlights.remove(h.id)}
                        className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                        aria-label="Delete highlight"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                      {typeof h.t === "number" && <span>@ {formatTime(h.t)}</span>}
                      {typeof h.page === "number" && <span>Page {h.page}</span>}
                      <button
                        type="button"
                        onClick={() => askAbout(h.text)}
                        className="ml-auto font-medium text-primary hover:underline"
                      >
                        Ask Tutor
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}

        {/* Tutor rail */}
        {railOpen ? (
          <div className="hidden w-[25.5rem] shrink-0 border-l border-border/70 bg-background md:flex md:flex-col xl:w-[29rem] 2xl:w-[32rem]">
            <TutorRail
              ctx={tutorCtx}
              injectPrompt={inject}
              onClearSelection={() => setSelection(null)}
              onClearTimestamp={() => setTimestamp(undefined)}
              onClearRegion={() => setRegion(null)}
              onPickMaterial={onPickMaterial}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRailOpen(true)}
            className="hidden w-11 shrink-0 flex-col items-center justify-start gap-2 border-l border-border/70 bg-muted/20 py-3 text-muted-foreground hover:bg-muted/40 hover:text-foreground md:flex"
            aria-label="Show tutor"
          >
            <PanelRightOpen className="h-4 w-4" />
            <span className="[writing-mode:vertical-rl] text-[10px] font-medium uppercase tracking-wide">
              AI Tutor
            </span>
          </button>
        )}
      </div>

      {/* Mobile tutor sheet */}
      {railOpen && (
        <div className="fixed inset-x-0 bottom-0 z-10 h-[58vh] border-t border-border/70 bg-background md:hidden">
          <TutorRail
            ctx={tutorCtx}
            injectPrompt={inject}
            onClearSelection={() => setSelection(null)}
            onClearTimestamp={() => setTimestamp(undefined)}
            onClearRegion={() => setRegion(null)}
            onPickMaterial={onPickMaterial}
          />
        </div>
      )}
    </div>
  );
}
