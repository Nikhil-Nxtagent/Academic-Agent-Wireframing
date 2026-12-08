import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Video, Youtube } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LearningItem } from "@/components/academic/subject-detail";
import { SelectionBar, type SelectionAnchor } from "./selection-bar";
import { formatTime, parseTranscript } from "./format";

export function VideoPane({
  item,
  onSelection,
  onAttachTimestamp,
  onSaveNote,
}: {
  item: LearningItem;
  onSelection: (payload: { text: string; t?: number }, explain?: boolean) => void;
  onAttachTimestamp: (t: number) => void;
  onSaveNote: (text: string, t?: number) => void;
}) {
  const cues = useMemo(() => {
    if (item.transcriptCues && item.transcriptCues.length > 0) return item.transcriptCues;
    if (item.transcript && item.transcript.trim()) return parseTranscript(item.transcript);
    return [];
  }, [item.transcript, item.transcriptCues]);

  const realUrl = item.url && item.url !== "#" ? item.url : null;
  const isYoutube = item.type === "youtube";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<SelectionAnchor | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  const duration = (item.durationMin ?? 6) * 60;

  // Simulated clock for placeholder playback so the transcript still syncs.
  useEffect(() => {
    if (!playing || (realUrl && !isYoutube)) return;
    const id = window.setInterval(() => {
      setTime((t) => (t + 1 > duration ? 0 : t + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, realUrl, isYoutube, duration]);

  const activeIndex = useMemo(() => {
    let idx = -1;
    cues.forEach((c, i) => {
      if (c.t <= time) idx = i;
    });
    return idx;
  }, [cues, time]);

  function seek(t: number) {
    setTime(t);
    if (videoRef.current) {
      videoRef.current.currentTime = t;
      void videoRef.current.play().catch(() => undefined);
    }
    onAttachTimestamp(t);
  }

  function handleMouseUp() {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (!text || !bodyRef.current || !sel || sel.rangeCount === 0) return setPos(null);
    if (!bodyRef.current.contains(sel.anchorNode)) return setPos(null);
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const bodyRect = bodyRef.current.getBoundingClientRect();
    setPos({
      x: rect.left - bodyRect.left + rect.width / 2,
      y: rect.top - bodyRect.top - 6,
      text,
    });
  }

  function clearSel() {
    setPos(null);
    window.getSelection()?.removeAllRanges();
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="overflow-hidden rounded-xl border border-border/70 bg-black shadow-sm">
          {realUrl && isYoutube ? (
            <iframe
              src={realUrl}
              title={item.title}
              allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
              className="aspect-video w-full"
            />
          ) : realUrl ? (
            <video
              ref={videoRef}
              src={realUrl}
              controls
              onTimeUpdate={(e) => setTime(Math.floor(e.currentTarget.currentTime))}
              className="aspect-video w-full"
            />
          ) : (
            <div className="relative flex aspect-video flex-col items-center justify-center gap-3 text-white/70">
              {isYoutube ? (
                <Youtube className="h-10 w-10 text-red-500" />
              ) : (
                <Video className="h-10 w-10 text-indigo-400" />
              )}
              <div className="text-sm text-white">{item.title}</div>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? "Pause preview" : "Play preview"}
              </button>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/15">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, (time / duration) * 100)}%` }}
                />
              </div>
              <div className="absolute bottom-3 right-3 text-[11px] tabular-nums text-white/60">
                {formatTime(time)} / {formatTime(duration)}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border/70 bg-background">
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Transcript
            </div>
            <div className="text-[11px] text-muted-foreground">
              {cues.length > 0 ? "Select any line to ask the Tutor" : ""}
            </div>
          </div>

          {cues.length === 0 ? (
            <div className="p-5 text-center">
              <div className="text-sm font-medium text-foreground">
                Transcript not added yet
              </div>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                Your teacher hasn't added a transcript for this video, so the Tutor can only
                answer general questions about the topic — not about a specific moment.
              </p>
            </div>
          ) : (
            <div
              ref={bodyRef}
              onMouseUp={handleMouseUp}
              className="relative space-y-1 p-3 text-sm leading-relaxed text-foreground"
            >
              {cues.map((line, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex gap-3 rounded-lg px-2 py-1.5 transition-colors",
                    i === activeIndex ? "bg-primary/10" : "hover:bg-muted/60",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => seek(line.t)}
                    className={cn(
                      "mt-0.5 h-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums",
                      i === activeIndex
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary",
                    )}
                    title="Jump here and attach this timestamp"
                  >
                    {formatTime(line.t)}
                  </button>
                  <p className="select-text">{line.text}</p>
                </div>
              ))}
              {pos && (
                <SelectionBar
                  pos={pos}
                  onAsk={() => {
                    onSelection({ text: pos.text, t: time });
                    clearSel();
                  }}
                  onExplain={() => {
                    onSelection({ text: pos.text, t: time }, true);
                    clearSel();
                  }}
                  onSave={() => {
                    onSaveNote(pos.text, time);
                    clearSel();
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
