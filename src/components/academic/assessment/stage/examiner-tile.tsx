import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Examiner } from "./examiners";
import { LivePill } from "./live-pill";

/**
 * The examiner tile: circular portrait with pulsing rings while the examiner
 * is asking, settling to a quiet state while it listens.
 */
export function ExaminerTile({
  examiner,
  speaking,
  statusLabel,
  tone = "accent",
  className,
}: {
  examiner: Examiner;
  speaking: boolean;
  statusLabel: string;
  tone?: "accent" | "live" | "recording" | "idle";
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col items-center justify-center gap-3 overflow-hidden stage-panel p-5",
        className,
      )}
    >
      <div className="relative aspect-square w-32 max-w-[40%] sm:w-36">
        {speaking && (
          <>
            <span
              className="absolute inset-0 rounded-full animate-pulse-ring"
              style={{ background: examiner.color, opacity: 0.5 }}
            />
            <span
              className="absolute inset-0 rounded-full animate-pulse-ring"
              style={{ background: examiner.color, opacity: 0.4, animationDelay: "0.5s" }}
            />
          </>
        )}
        {examiner.image && !imgFailed ? (
          <img
            src={examiner.image}
            alt={`${examiner.name}, AI examiner`}
            onError={() => setImgFailed(true)}
            className="relative h-full w-full rounded-full bg-white object-cover"
          />
        ) : (
          <div
            className="relative flex h-full w-full items-center justify-center rounded-full text-3xl font-bold text-white"
            style={{ background: examiner.color }}
          >
            {examiner.name[0]}
          </div>
        )}
      </div>
      <div className="text-center">
        <div className="truncate text-sm font-bold text-white">{examiner.name}</div>
        <div className="truncate text-[11px] text-white/50">{examiner.title}</div>
      </div>
      <LivePill className="absolute right-3 top-3" label={statusLabel} tone={tone} />
    </div>
  );
}
