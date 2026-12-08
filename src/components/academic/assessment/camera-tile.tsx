import { useEffect, useRef, useState } from "react";
import { CameraOff, Mic, MicOff, Video } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Live candidate preview. The stream is shown locally only — nothing is
 * recorded, uploaded or analysed.
 */
export function CameraTile({
  enabled,
  micEnabled,
  className,
  onStatus,
}: {
  enabled: boolean;
  micEnabled: boolean;
  className?: string;
  onStatus?: (ok: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let ctx: AudioContext | null = null;
    let cancelled = false;

    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: micEnabled })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        onStatus?.(true);
        if (micEnabled && s.getAudioTracks().length) {
          ctx = new AudioContext();
          const src = ctx.createMediaStreamSource(s);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteTimeDomainData(buf);
            let peak = 0;
            for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
            setLevel(peak);
            raf = requestAnimationFrame(tick);
          };
          tick();
        }
      })
      .catch(() => {
        setError("Camera unavailable");
        onStatus?.(false);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ctx?.close().catch(() => {});
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [enabled, micEnabled, onStatus]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-muted/40",
        className,
      )}
    >
      {enabled && !error ? (
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full scale-x-[-1] object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-4 text-center">
          <CameraOff className="h-5 w-5 text-muted-foreground" />
          <span className="text-[11px] text-muted-foreground">
            {enabled ? "Camera unavailable — the attempt continues" : "Camera off"}
          </span>
        </div>
      )}

      <div className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-full bg-background/80 px-2.5 py-1 backdrop-blur">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-foreground">
          <Video className="h-3 w-3 text-primary" /> You
        </span>
        {micEnabled ? (
          <span className="ml-auto flex items-center gap-1">
            <Mic className="h-3 w-3 text-primary" />
            <span className="flex h-2.5 items-end gap-[2px]">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full bg-primary transition-all"
                  style={{ height: `${Math.max(3, Math.min(10, level * 26 - i * 2))}px` }}
                />
              ))}
            </span>
          </span>
        ) : (
          <MicOff className="ml-auto h-3 w-3 text-muted-foreground" />
        )}
      </div>
    </div>
  );
}
