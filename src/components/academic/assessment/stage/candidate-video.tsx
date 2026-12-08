import { useEffect, useRef, useState } from "react";
import { VideoOff } from "lucide-react";

/**
 * Candidate self-view for the examiner stage. Requests the camera on mount,
 * mirrors the preview, and falls back to an initials tile when it is blocked.
 */
export function CandidateVideo({
  name = "You",
  initials = "You",
  className = "",
}: {
  name?: string;
  initials?: string;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<"idle" | "live" | "off">("idle");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus("live");
      } catch {
        if (!cancelled) setStatus("off");
      }
    };
    void start();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className={"relative overflow-hidden stage-panel " + className}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={
          "h-full w-full object-cover [transform:scaleX(-1)] " +
          (status === "live" ? "" : "hidden")
        }
      />
      {status !== "live" && (
        <div className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-3 p-3 text-center">
          <div className="flex aspect-square h-16 items-center justify-center rounded-full bg-white/10 text-2xl font-bold text-white">
            {initials}
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/55">
            <VideoOff className="h-3.5 w-3.5 shrink-0" />
            {status === "off" ? "Camera off" : "Starting camera…"}
          </div>
        </div>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 stage-video-vignette"
        style={{ borderRadius: "20px" }}
      />
      <span className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full stage-chip px-2.5 py-1 text-[11px] font-medium text-white/90">
        You · {name}
      </span>
    </div>
  );
}
