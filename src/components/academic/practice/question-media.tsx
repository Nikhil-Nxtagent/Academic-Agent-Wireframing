import { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { youtubeEmbedUrl } from "./media-catalog";
import type { PracticeMedia } from "./practice-types";

export function QuestionMedia({
  media,
  className,
}: {
  media: PracticeMedia;
  className?: string;
}) {
  if (media.kind === "audio") {
    return <AudioQuestionPlayer media={media} className={className} />;
  }

  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-muted/30",
        className,
      )}
    >
      {media.kind === "image" && (
        <img
          src={media.url}
          alt={media.caption ?? "Question media"}
          className="max-h-72 w-full bg-background object-contain"
          loading="lazy"
        />
      )}
      {media.kind === "video" && (
        <video
          key={media.url}
          src={media.url}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full bg-black"
        />
      )}
      {media.kind === "youtube" && (
        <iframe
          key={media.url}
          src={youtubeEmbedUrl(media.url)}
          title={media.caption ?? "Question video"}
          allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full"
        />
      )}
      {media.caption && (
        <figcaption className="border-t border-border bg-card px-3 py-1.5 text-[11px] text-muted-foreground">
          {media.caption}
        </figcaption>
      )}
    </figure>
  );
}

function fmt(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Listen-and-answer stem: a compact, branded audio player. */
export function AudioQuestionPlayer({
  media,
  className,
}: {
  media: PracticeMedia;
  className?: string;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setTime(0);
    setDuration(0);
  }, [media.url]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };

  const restart = () => {
    const el = ref.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play();
  };

  const pct = duration ? (time / duration) * 100 : 0;

  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-4",
        className,
      )}
    >
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-primary">
        <Headphones className="h-3.5 w-3.5" /> Listen &amp; answer
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause audio" : "Play audio"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-105 active:scale-95"
        >
          {playing ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="ml-0.5 h-5 w-5" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            aria-label="Audio position"
            onChange={(e) => {
              const el = ref.current;
              if (!el) return;
              el.currentTime = Number(e.target.value);
              setTime(Number(e.target.value));
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
            style={{
              background: `linear-gradient(to right, var(--primary) ${pct}%, var(--muted) ${pct}%)`,
            }}
          />
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>{fmt(time)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={restart}
          aria-label="Replay audio from the start"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      <audio
        ref={ref}
        key={media.url}
        src={media.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        className="hidden"
      />

      {media.caption && (
        <figcaption className="mt-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
          {media.caption}
        </figcaption>
      )}
    </figure>
  );
}
