import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { AlertTriangle, Loader2 } from "lucide-react";
import { SelectionBar, type SelectionAnchor } from "./selection-bar";
import type { Highlight, HighlightRect } from "./highlights";

let libPromise: Promise<typeof import("pdfjs-dist")> | null = null;
function loadLib() {
  if (!libPromise) {
    libPromise = import("pdfjs-dist").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = workerUrl;
      return lib;
    });
  }
  return libPromise;
}

export type PdfSelection = {
  text: string;
  page: number;
  rects: HighlightRect[];
};

type Props = {
  url: string;
  /** Percentage zoom, 100 = fit to width. */
  zoom: number;
  highlights: Highlight[];
  jump?: { page: number; nonce: number } | null;
  onNumPages: (n: number) => void;
  onVisiblePage: (n: number) => void;
  onAsk: (sel: PdfSelection, explain?: boolean) => void;
  onSaveNote: (sel: PdfSelection) => void;
  onFailed?: () => void;
};

export function PdfPane({
  url,
  zoom,
  highlights,
  jump,
  onNumPages,
  onVisiblePage,
  onAsk,
  onSaveNote,
  onFailed,
}: Props) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  const [baseWidth, setBaseWidth] = useState(760);
  const [pos, setPos] = useState<(SelectionAnchor & { sel: PdfSelection }) | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDoc(null);
    setFailed(false);
    loadLib()
      .then((lib) => lib.getDocument({ url }).promise)
      .then((d) => {
        if (cancelled) return;
        setDoc(d);
        onNumPages(d.numPages);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        onFailed?.();
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Measure available width so 100% zoom fits the pane.
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => setBaseWidth(Math.max(280, el.clientWidth - 8));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track which page is mostly in view.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !doc) return;
    const io = new IntersectionObserver(
      (entries) => {
        let best: IntersectionObserverEntry | null = null;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          if (!best || e.intersectionRatio > best.intersectionRatio) best = e;
        }
        if (best) {
          const n = Number((best.target as HTMLElement).dataset.pdfPage);
          if (n) onVisiblePage(n);
        }
      },
      { threshold: [0.15, 0.5, 0.85] },
    );
    host.querySelectorAll<HTMLElement>("[data-pdf-page]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [doc, onVisiblePage]);

  useEffect(() => {
    if (!jump || !hostRef.current) return;
    const el = hostRef.current.querySelector<HTMLElement>(`[data-pdf-page="${jump.page}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [jump?.nonce, jump?.page]);

  const handleMouseUp = useCallback(() => {
    const sel = window.getSelection();
    const text = sel?.toString().replace(/\s+/g, " ").trim() ?? "";
    if (!text || !sel || sel.rangeCount === 0 || !hostRef.current) {
      setPos(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const anchorEl =
      range.startContainer.nodeType === 1
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;
    const pageEl = anchorEl?.closest<HTMLElement>("[data-pdf-page]");
    if (!pageEl || !hostRef.current.contains(pageEl)) {
      setPos(null);
      return;
    }
    const page = Number(pageEl.dataset.pdfPage);
    const pageRect = pageEl.getBoundingClientRect();
    const hostRect = hostRef.current.getBoundingClientRect();
    const rects: HighlightRect[] = Array.from(range.getClientRects())
      .filter((r) => r.width > 1 && r.height > 1)
      .map((r) => ({
        page,
        x: ((r.left - pageRect.left) / pageRect.width) * 100,
        y: ((r.top - pageRect.top) / pageRect.height) * 100,
        w: (r.width / pageRect.width) * 100,
        h: (r.height / pageRect.height) * 100,
      }));
    const first = range.getBoundingClientRect();
    setPos({
      x: first.left - hostRect.left + first.width / 2,
      y: first.top - hostRect.top - 6,
      text,
      sel: { text, page, rects },
    });
  }, []);

  function clear() {
    setPos(null);
    window.getSelection()?.removeAllRanges();
  }

  if (failed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <AlertTriangle className="h-8 w-8 text-amber-500" />
        <div className="text-sm font-medium text-foreground">
          This document couldn’t be displayed here
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-primary hover:underline"
        >
          Open the original file
        </a>
      </div>
    );
  }

  const pageWidth = Math.round((baseWidth * zoom) / 100);

  return (
    <div ref={hostRef} onMouseUp={handleMouseUp} className="relative w-full">
      {!doc ? (
        <div className="flex h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading document…
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 pb-6">
          {Array.from({ length: doc.numPages }, (_, i) => i + 1).map((n) => (
            <PdfPage
              key={n}
              doc={doc}
              pageNumber={n}
              width={pageWidth}
              highlights={highlights}
            />
          ))}
        </div>
      )}

      {pos && (
        <SelectionBar
          pos={pos}
          onAsk={() => {
            onAsk(pos.sel);
            clear();
          }}
          onExplain={() => {
            onAsk(pos.sel, true);
            clear();
          }}
          onSave={() => {
            onSaveNote(pos.sel);
            clear();
          }}
        />
      )}
    </div>
  );
}

function PdfPage({
  doc,
  pageNumber,
  width,
  highlights,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  highlights: Highlight[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: width, h: Math.round(width * 1.414) });

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void } | null = null;

    (async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      setSize({ w: viewport.width, h: viewport.height });

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const renderTask = page.render({
        canvasContext: ctx,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      });
      task = renderTask;
      try {
        await renderTask.promise;
      } catch (err) {
        if (import.meta.env.DEV) console.warn("pdf render failed", err);
        return;
      }
      if (cancelled) return;

      const layer = textRef.current;
      if (!layer) return;
      layer.replaceChildren();
      layer.style.setProperty("--scale-factor", String(scale));
      layer.style.setProperty("--total-scale-factor", String(scale));
      const lib = await loadLib();
      if (cancelled) return;
      const textLayer = new lib.TextLayer({
        textContentSource: page.streamTextContent(),
        container: layer,
        viewport,
      });
      await textLayer.render().catch((err: unknown) => {
        if (import.meta.env.DEV) console.warn("pdf text layer failed", err);
      });
    })().catch((err: unknown) => {
      if (import.meta.env.DEV) console.warn("pdf page failed", err);
    });

    return () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        /* noop */
      }
    };
  }, [doc, pageNumber, width]);

  const marks = highlights.flatMap((h) =>
    (h.rects ?? []).filter((r) => r.page === pageNumber).map((r, i) => ({ ...r, key: `${h.id}-${i}` })),
  );

  return (
    <div
      data-pdf-page={pageNumber}
      className="relative overflow-hidden rounded-lg border border-border/70 bg-background shadow-sm"
      style={{ width: size.w, height: size.h }}
    >
      <canvas ref={canvasRef} className="block" />
      <div ref={textRef} className="pdf-text-layer" />
      <div className="pointer-events-none absolute inset-0">
        {marks.map((m) => (
          <span
            key={m.key}
            className="pdf-highlight absolute rounded-[2px] bg-amber-300/40 mix-blend-multiply"
            style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}
          />
        ))}
      </div>
      <span className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-background/80 px-1.5 text-[10px] font-medium text-muted-foreground">
        {pageNumber}
      </span>
    </div>
  );
}
