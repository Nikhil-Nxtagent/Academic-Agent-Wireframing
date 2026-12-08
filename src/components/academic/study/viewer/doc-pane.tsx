import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Minus,
  NotebookPen,
  Plus,
  Presentation,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { LearningItem } from "@/components/academic/subject-detail";
import type { Highlight, HighlightRect } from "./highlights";
import { NotesDialog } from "./notes-dialog";
import { PdfPane } from "./pdf-pane";

export type SelectionPayload = {
  text: string;
  page?: number;
  rects?: HighlightRect[];
};

export function DocPane({
  item,
  highlights,
  jump,
  onSelection,
  onRegion,
  onSaveNote,
}: {
  item: LearningItem;
  highlights: Highlight[];
  jump?: { page: number; nonce: number } | null;
  onSelection: (p: SelectionPayload, explain?: boolean) => void;
  onRegion: (label: string, page: number) => void;
  onSaveNote: (text: string, page?: number, rects?: HighlightRect[]) => void;
}) {
  const isSlides = item.type === "ppt";
  const realUrl = item.url && item.url !== "#" ? item.url : null;
  const isPdf = item.type === "pdf" && !!realUrl;

  const [pdfPages, setPdfPages] = useState<number | null>(null);
  const [pdfFailed, setPdfFailed] = useState(false);
  const fallbackPages = isSlides ? 8 : item.type === "pdf" ? 12 : 1;
  const totalPages = isPdf && pdfPages ? pdfPages : fallbackPages;

  const [page, setPage] = useState(1);
  const [pdfJump, setPdfJump] = useState<{ page: number; nonce: number } | null>(null);
  const [zoom, setZoom] = useState(100);
  const [regionMode, setRegionMode] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPage(1);
    setZoom(100);
    setPdfPages(null);
    setPdfFailed(false);
  }, [item.id]);

  useEffect(() => {
    if (jump) setPdfJump(jump);
  }, [jump?.nonce, jump?.page]);

  const gotoPage = useCallback((n: number) => {
    setPage(n);
    setPdfJump({ page: n, nonce: Date.now() });
  }, []);

  const handleVisiblePage = useCallback((n: number) => setPage(n), []);
  const handleNumPages = useCallback((n: number) => setPdfPages(n), []);

  function startDrag(e: React.MouseEvent) {
    if (!regionMode || !stageRef.current) return;
    e.preventDefault();
    const r = stageRef.current.getBoundingClientRect();
    const sx = e.clientX - r.left;
    const sy = e.clientY - r.top;
    setDrag({ x: sx, y: sy, w: 0, h: 0 });
    const move = (ev: MouseEvent) => {
      setDrag({
        x: Math.min(sx, ev.clientX - r.left),
        y: Math.min(sy, ev.clientY - r.top),
        w: Math.abs(ev.clientX - r.left - sx),
        h: Math.abs(ev.clientY - r.top - sy),
      });
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      setDrag((d) => {
        if (d && d.w > 12 && d.h > 12) {
          const pct = (v: number, total: number) => Math.round((v / total) * 100);
          onRegion(
            `${isSlides ? "Slide" : "Page"} ${page}, area ${pct(d.x, r.width)}–${pct(d.x + d.w, r.width)}% across, ${pct(d.y, r.height)}–${pct(d.y + d.h, r.height)}% down`,
            page,
          );
        }
        return null;
      });
      setRegionMode(false);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  const Placeholder = isSlides ? Presentation : item.type === "image" ? ImageIcon : FileText;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 bg-background/80 px-3 py-2 backdrop-blur">
        {totalPages > 1 && (
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-1 py-0.5">
            <button
              type="button"
              onClick={() => gotoPage(Math.max(1, page - 1))}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 text-[11px] font-medium tabular-nums text-foreground">
              {isSlides ? "Slide" : "Page"} {page}/{totalPages}
            </span>
            <button
              type="button"
              onClick={() => gotoPage(Math.min(totalPages, page + 1))}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1 rounded-lg border border-border bg-background px-1 py-0.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="px-1 text-[11px] font-medium tabular-nums text-foreground">{zoom}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(200, z + 10))}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Fit to width"
            title="Fit to width"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setRegionMode((v) => !v)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
            regionMode
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          <Crop className="h-3.5 w-3.5" />
          {regionMode ? "Drag over the area" : "Ask about an area"}
        </button>

        {item.type === "image" && (
          <button
            type="button"
            onClick={() =>
              onSelection({ text: `the diagram “${item.title}”`, page: 1 }, true)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Ask about this diagram
          </button>
        )}

        <button
          type="button"
          onClick={() => setNotesOpen(true)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <NotebookPen className="h-3.5 w-3.5" />
          Notes
        </button>
      </div>

      {/* Document stage */}
      <div className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4">
        <div className="mx-auto w-full max-w-6xl">
          <div
            ref={stageRef}
            onMouseDown={startDrag}
            className={cn("relative", regionMode && "cursor-crosshair select-none")}
          >
            {isPdf && !pdfFailed ? (
              <PdfPane
                url={realUrl!}
                zoom={zoom}
                highlights={highlights}
                jump={pdfJump}
                onNumPages={handleNumPages}
                onVisiblePage={handleVisiblePage}
                onAsk={(sel, explain) =>
                  onSelection({ text: sel.text, page: sel.page, rects: sel.rects }, explain)
                }
                onSaveNote={(sel) => onSaveNote(sel.text, sel.page, sel.rects)}
                onFailed={() => setPdfFailed(true)}
              />
            ) : (
              <div
                className="mx-auto overflow-hidden rounded-xl border border-border/70 bg-background shadow-sm"
                style={{ width: `${zoom}%`, maxWidth: "100%" }}
              >
                {item.type === "image" && realUrl ? (
                  <img src={realUrl} alt={item.title} className="w-full object-contain" />
                ) : (
                  <div className="flex h-[62vh] flex-col items-center justify-center gap-3 bg-gradient-to-b from-muted/60 to-background p-8">
                    <Placeholder className="h-10 w-10 text-muted-foreground" />
                    <div className="text-sm font-medium text-foreground">{item.title}</div>
                    <div className="max-w-md text-center text-xs text-muted-foreground">
                      {pdfFailed
                        ? "This document couldn’t be displayed here. Open the original, or drag over an area to ask the Tutor about it."
                        : isSlides
                          ? `Slide ${page} of ${totalPages}. Open Notes to read and select text, or drag over an area to ask about it.`
                          : "Open Notes to read and select text, or drag over an area to ask the Tutor about it."}
                    </div>
                    {realUrl && (
                      <a
                        href={realUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Open the original file
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {regionMode && <div className="pointer-events-none absolute inset-0 bg-primary/5" />}
            {drag && (
              <div
                className="pointer-events-none absolute rounded border-2 border-primary bg-primary/10"
                style={{ left: drag.x, top: drag.y, width: drag.w, height: drag.h }}
              />
            )}
          </div>
        </div>
      </div>

      <NotesDialog
        item={item}
        open={notesOpen}
        page={page}
        onOpenChange={setNotesOpen}
        onSelection={(text, explain) => onSelection({ text, page }, explain)}
        onSaveNote={(text) => onSaveNote(text, page)}
      />
    </div>
  );
}
