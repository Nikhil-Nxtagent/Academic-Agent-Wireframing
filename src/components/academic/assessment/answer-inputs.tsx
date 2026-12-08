import { useEffect, useRef, useState } from "react";
import { Mic, Play, RotateCcw, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import type { AssessmentQuestion, AssessmentResponse } from "./assessment-types";

const countWords = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function ShortAnswerInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="mt-4 space-y-1.5">
      <Input
        value={value}
        placeholder="Type your answer…"
        onChange={(e) => onChange(e.target.value)}
        className="h-11 text-sm"
      />
      <p className="text-[11px] text-muted-foreground">
        One or two sentences — {countWords(value)} words so far.
      </p>
    </div>
  );
}

export function EssayAnswerInput({
  question,
  value,
  onChange,
}: {
  question: AssessmentQuestion;
  value: string;
  onChange: (v: string) => void;
}) {
  const min = question.wordLimit?.min ?? 400;
  const max = question.wordLimit?.max ?? 500;
  const w = countWords(value);
  const tone = w === 0 ? "muted" : w < min ? "amber" : w <= max ? "emerald" : "destructive";

  return (
    <div className="mt-4 space-y-2">
      <Textarea
        value={value}
        rows={14}
        placeholder={`Write ${min}–${max} words. Take a position, support it, then acknowledge a trade-off.`}
        onChange={(e) => {
          const next = e.target.value;
          // Hard cap: stop accepting new words past the band.
          if (countWords(next) > max + 25 && next.length > value.length) return;
          onChange(next);
        }}
        className="resize-y text-sm leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
            tone === "emerald" && "bg-emerald-500/10 text-emerald-700",
            tone === "amber" && "bg-amber-500/10 text-amber-700",
            tone === "destructive" && "bg-destructive/10 text-destructive",
            tone === "muted" && "bg-muted text-muted-foreground",
          )}
        >
          {w} / {min}–{max} words
        </span>
        <div className="h-1.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              tone === "destructive" ? "bg-destructive" : "bg-primary",
            )}
            style={{ width: `${Math.min(100, (w / max) * 100)}%` }}
          />
        </div>
        <span className="text-[11px] text-muted-foreground">Answer autosaves as you type</span>
      </div>
    </div>
  );
}

export function CodeAnswerInput({
  question,
  value,
  onChange,
}: {
  question: AssessmentQuestion;
  value: string;
  onChange: (v: string) => void;
}) {
  const lines = value.split("\n").length;
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-border bg-[color-mix(in_oklch,var(--foreground)_4%,var(--card))]">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
          {question.language ?? "code"}
        </span>
        <span className="text-[11px] tabular-nums text-muted-foreground">{lines} lines</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto h-7 gap-1.5 text-[11px]"
          onClick={() => onChange(question.starterCode ?? "")}
        >
          <RotateCcw className="h-3 w-3" /> Reset to starter
        </Button>
      </div>
      <div className="flex">
        <div className="select-none border-r border-border bg-muted/40 px-2 py-3 text-right font-mono text-[11px] leading-6 text-muted-foreground">
          {Array.from({ length: Math.max(lines, 8) }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          value={value}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Tab") return;
            e.preventDefault();
            const el = e.currentTarget;
            const s = el.selectionStart;
            onChange(`${value.slice(0, s)}  ${value.slice(el.selectionEnd)}`);
            requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
          }}
          placeholder={question.starterCode ?? "// write your solution"}
          className="min-h-[240px] flex-1 resize-y bg-transparent p-3 font-mono text-[13px] leading-6 text-foreground outline-none"
        />
      </div>
    </div>
  );
}

type SpeechCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognition(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, SpeechCtor | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceAnswerInput({
  question,
  response,
  onChange,
}: {
  question: AssessmentQuestion;
  response: AssessmentResponse;
  onChange: (next: AssessmentResponse) => void;
}) {
  const maxSeconds = question.maxRecordSeconds ?? 120;
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(response.seconds ?? 0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const srRef = useRef<InstanceType<SpeechCtor> | null>(null);
  const cleanupRef = useRef<() => void>(() => {});

  useEffect(() => () => cleanupRef.current(), []);

  const stop = () => {
    recRef.current?.state === "recording" && recRef.current.stop();
    srRef.current?.stop();
    cleanupRef.current();
    setRecording(false);
  };

  const start = async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone unavailable — check microphone access and try recording again.");
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    recRef.current = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      onChange({ ...response, audioUrl: URL.createObjectURL(blob), seconds });
    };
    rec.start();

    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
      setLevel(peak);
      raf = requestAnimationFrame(tick);
    };
    tick();

    const started = Date.now();
    const timer = window.setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      setSeconds(s);
      if (s >= maxSeconds) stop();
    }, 500);

    const SR = getSpeechRecognition();
    if (SR) {
      const sr = new SR();
      srRef.current = sr;
      sr.continuous = true;
      sr.interimResults = true;
      sr.lang = "en-US";
      sr.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) text += `${e.results[i][0].transcript} `;
        onChange({ ...response, transcript: text.trim() });
      };
      sr.onerror = () => {};
      try {
        sr.start();
      } catch {
        /* Speech recognition unavailable — audio recording still works. */
      }
    }

    cleanupRef.current = () => {
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
      ctx.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop());
      setLevel(0);
    };
    setSeconds(0);
    setRecording(true);
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={recording ? stop : start}
          className={cn("gap-1.5", recording && "bg-destructive hover:bg-destructive/90")}
        >
          {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {recording ? "Stop recording" : response.audioUrl ? "Record again" : "Record answer"}
        </Button>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
          {mmss} / {String(Math.floor(maxSeconds / 60)).padStart(2, "0")}:
          {String(maxSeconds % 60).padStart(2, "0")}
        </span>
        <div className="flex h-8 flex-1 items-center gap-[3px]">
          {Array.from({ length: 32 }, (_, i) => (
            <span
              key={i}
              className={cn(
                "w-full rounded-full transition-all duration-100",
                recording ? "bg-primary" : "bg-muted",
              )}
              style={{
                height: recording
                  ? `${4 + Math.abs(Math.sin(i * 0.7 + seconds)) * level * 26}px`
                  : "4px",
              }}
            />
          ))}
        </div>
      </div>

      {response.audioUrl && !recording && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2">
          <Play className="h-3.5 w-3.5 text-primary" />
          <audio controls src={response.audioUrl} className="h-8 w-full" />
        </div>
      )}

      {error && <p className="text-[11px] text-destructive">{error}</p>}

    </div>
  );
}
