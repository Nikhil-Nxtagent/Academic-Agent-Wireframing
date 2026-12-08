import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mic,
  RotateCcw,
  Square,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuestionMedia } from "../practice/question-media";
import type { AssessmentResponse, AssessmentQuestion } from "./assessment-types";
import {
  DEFAULT_EXAMINER,
  EXAMINERS,
  loadExaminer,
  saveExaminer,
  type Examiner,
} from "./stage/examiners";
import { ExaminerTile } from "./stage/examiner-tile";
import { CandidateVideo } from "./stage/candidate-video";

type VivaConfig = NonNullable<{
  thinkSeconds: number;
  answerSeconds: number;
  followUps: number;
  retake: boolean;
}>;

type Phase = "ask" | "record" | "review";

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

/**
 * The viva voce stage — a dark interview room in the same visual language as
 * the AI interview screens. The examiner avatar asks the question, the
 * candidate answers by voice on camera within a fixed window, then moves on.
 * Nothing is shown that gives away the marking scheme, and no transcript
 * editing happens here: the audio, video and speech are all processed after
 * the assessment ends.
 */
export function VivaStage({
  viva,
  q,
  index,
  total,
  response,
  setResponse,
  onPrevious,
  onNext,
  onSubmit,
  isLast,
}: {
  viva: VivaConfig;
  q: AssessmentQuestion;
  index: number;
  total: number;
  response: AssessmentResponse;
  setResponse: (patch: Partial<AssessmentResponse>) => void;
  onPrevious?: () => void;
  onNext: () => void;
  onSubmit: () => void;
  isLast: boolean;
}) {
  const [examiner, setExaminer] = useState<Examiner | null>(null);
  const [picking, setPicking] = useState(true);

  useEffect(() => {
    const saved = loadExaminer();
    setExaminer(saved ?? DEFAULT_EXAMINER);
    setPicking(!saved);
  }, []);

  const [phase, setPhase] = useState<Phase>("ask");
  const [thinkLeft, setThinkLeft] = useState(viva.thinkSeconds);
  const [answerLeft, setAnswerLeft] = useState(viva.answerSeconds);
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [micFailed, setMicFailed] = useState(false);
  const [reRecorded, setReRecorded] = useState(false);

  const recRef = useRef<MediaRecorder | null>(null);
  const srRef = useRef<InstanceType<SpeechCtor> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);

  const answerSeconds = q.maxRecordSeconds
    ? Math.min(q.maxRecordSeconds, viva.answerSeconds)
    : viva.answerSeconds;

  // ---- thinking window: examiner "asks", candidate reads ------------------
  useEffect(() => {
    setPhase("ask");
    setThinkLeft(viva.thinkSeconds);
    setAnswerLeft(answerSeconds);
    setReRecorded(false);
  }, [q.id, viva.thinkSeconds, answerSeconds]);

  // ---- examiner voice: play the pre-generated question audio ------------
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (picking || !q.ttsUrl) {
      setPlaying(false);
      return;
    }
    const audio = new Audio(q.ttsUrl);
    setPlaying(true);
    const stop = () => setPlaying(false);
    audio.onended = stop;
    audio.onerror = stop;
    audio.play().catch(stop);
    return () => {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    };
  }, [q.id, q.ttsUrl, picking]);

  useEffect(() => {
    if (phase !== "ask" || picking || playing) return;
    if (thinkLeft <= 0) {
      setPhase("record");
      return;
    }
    const t = window.setTimeout(() => setThinkLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, thinkLeft, picking, playing]);

  const cleanup = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    cancelAnimationFrame(rafRef.current);
    ctxRef.current?.close().catch(() => {});
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current = null;
    timerRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  // ---- recording window ----------------------------------------------------
  const stopRecording = useCallback(() => {
    if (recRef.current?.state === "recording") recRef.current.stop();
    srRef.current?.stop();
    cleanup();
    setRecording(false);
    setPhase("review");
  }, [cleanup]);

  const startRecording = useCallback(async () => {
    setMicFailed(false);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicFailed(true);
      setPhase("review");
      return;
    }
    streamRef.current = stream;
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    recRef.current = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      setResponse({
        audioUrl: URL.createObjectURL(blob),
        seconds: Math.round((Date.now() - startedAtRef.current) / 1000),
      });
    };
    rec.start();

    const ctx = new AudioContext();
    ctxRef.current = ctx;
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
      setLevel(peak);
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();

    // Speech is captured quietly in the background; it is only used after the
    // assessment ends, never shown or edited during the viva.
    const SR = getSpeechRecognition();
    if (SR) {
      const sr = new SR();
      srRef.current = sr;
      sr.continuous = true;
      sr.interimResults = true;
      sr.lang = "en-US";
      let existing = response.transcript ?? "";
      sr.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) text += `${e.results[i][0].transcript} `;
        setResponse({ transcript: (existing + " " + text).trim() });
        existing = text.trim();
      };
      sr.onerror = () => {};
      try {
        sr.start();
      } catch {
        /* speech recognition unavailable — recording still works */
      }
    }

    startedAtRef.current = Date.now();
    setAnswerLeft(answerSeconds);
    setRecording(true);
    timerRef.current = window.setInterval(() => {
      const left = answerSeconds - Math.floor((Date.now() - startedAtRef.current) / 1000);
      setAnswerLeft(Math.max(0, left));
      if (left <= 0) stopRecording();
    }, 250);
  }, [answerSeconds, response.transcript, setResponse, stopRecording]);

  // auto-start the recorder when the answer window opens
  useEffect(() => {
    if (phase !== "record" || picking) return;
    void startRecording();
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, picking]);

  const canAdvance = !!(response.transcript?.trim() || response.audioUrl);
  // With audio, the avatar speaks only while the clip plays.
  const speaking = phase === "ask" && (q.ttsUrl ? playing : true);
  const statusLabel = picking
    ? "Ready when you are"
    : phase === "ask" && (!q.ttsUrl || playing)
      ? "Asking the question…"
      : phase === "ask" || phase === "record"
        ? "Listening for your answer"
        : "Answer captured";
  const barCount = 36;
  const bars = useMemo(() => Array.from({ length: barCount }, (_, i) => i), []);

  if (picking && examiner) {
    return (
      <ExaminerPicker
        selected={examiner}
        onSelect={setExaminer}
        onStart={() => {
          saveExaminer(examiner.id);
          setPicking(false);
        }}
      />
    );
  }
  if (!examiner) return null;

  return (
    <div className="overflow-hidden rounded-2xl bg-stage p-4 sm:p-5">
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)]">
            <ExaminerTile
              examiner={examiner}
              speaking={speaking}
              statusLabel={statusLabel}
              tone={phase === "record" ? "recording" : speaking ? "accent" : "live"}
              className="min-h-[15rem]"
            />
          </div>

          {/* Question — number and answer type only */}
          <div key={q.id} className="question-enter stage-panel p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                Question {index + 1} of {total}
              </span>
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-white/70">
                Spoken answer
              </span>
            </div>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-white">
              {q.stem}
            </p>
            {q.media && <QuestionMedia media={q.media} className="mt-3" />}
          </div>

          {/* Recording controls */}
          <div className="flex flex-wrap items-center gap-3">
            {phase === "ask" && (
              <p className="text-xs text-white/70">
                You have <span className="font-semibold text-white">{thinkLeft}s</span> to read the
                question. Recording starts automatically.
              </p>
            )}
            {phase === "record" && (
              <>
                <Button
                  type="button"
                  onClick={stopRecording}
                  className="gap-1.5 bg-destructive hover:bg-destructive/90"
                >
                  <Square className="h-4 w-4" /> Stop &amp; review
                </Button>
                <div className="flex h-8 flex-1 items-center gap-[3px]">
                  {bars.map((i) => (
                    <span
                      key={i}
                      className="w-full rounded-full bg-white/70 transition-all duration-100"
                      style={{
                        height: `${4 + Math.abs(Math.sin(i * 0.7 + Date.now() / 600)) * level * 30}px`,
                      }}
                    />
                  ))}
                </div>
                <span className="rounded-full stage-chip px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white">
                  {fmt(answerLeft)} / {fmt(answerSeconds)}
                </span>
              </>
            )}
            {phase === "review" && (
              <>
                {response.audioUrl && (
                  <audio controls src={response.audioUrl} className="h-9 w-full max-w-xs" />
                )}
                {viva.retake && !reRecorded && !micFailed && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      setReRecorded(true);
                      setAnswerLeft(answerSeconds);
                      setPhase("record");
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Re-record
                  </Button>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {onPrevious && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
                      onClick={onPrevious}
                    >
                      <ArrowLeft className="h-4 w-4" /> Previous
                    </Button>
                  )}
                  {isLast ? (
                    <Button size="sm" className="gap-1.5" disabled={!canAdvance} onClick={onSubmit}>
                      <Check className="h-4 w-4" /> Submit viva
                    </Button>
                  ) : (
                    <Button size="sm" className="gap-1.5" disabled={!canAdvance} onClick={onNext}>
                      Next question <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </>
            )}
            {recording && <span className="sr-only">Recording your answer</span>}
          </div>

          {/* Only when the microphone is unavailable do we fall back to typing. */}
          {phase === "review" && micFailed && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
                Microphone unavailable — type your answer
              </div>
              <Textarea
                rows={5}
                value={response.transcript ?? ""}
                placeholder="Type your answer here so your attempt is not lost."
                onChange={(e) => setResponse({ transcript: e.target.value })}
                className="border-white/15 bg-white/5 text-sm leading-relaxed text-white placeholder:text-white/40"
              />
            </div>
          )}
          {phase === "review" && !micFailed && (
            <p className="text-[11px] text-white/60">
              Your answer has been captured. The recording and video are processed after the
              assessment ends.
            </p>
          )}
        </div>

        {/* Candidate rail */}
        <aside className="space-y-3 lg:sticky lg:top-24">
          <CandidateVideo className="aspect-[4/3] w-full" />
          <div className="stage-panel p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
              <Mic className="h-3.5 w-3.5" /> Viva rules
            </div>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[11px] leading-relaxed text-white/60">
              <li>Camera and microphone stay on for the whole viva.</li>
              <li>Answer by speaking — no typing during the answer window.</li>
              <li>Tab switches and lost focus are recorded on your report.</li>
              {viva.retake && <li>You may re-record each answer once.</li>}
              {viva.followUps > 0 && (
                <li>
                  The examiner may ask {viva.followUps} follow-up probe
                  {viva.followUps === 1 ? "" : "s"}.
                </li>
              )}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ExaminerPicker({
  selected,
  onSelect,
  onStart,
}: {
  selected: Examiner;
  onSelect: (e: Examiner) => void;
  onStart: () => void;
}) {
  return (
    <div className="rounded-2xl bg-stage p-6 sm:p-8">
      <div className="mx-auto max-w-3xl text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">
          Before you begin
        </div>
        <h2 className="mt-1 text-lg font-bold text-white">Choose your examiner</h2>
        <p className="mt-1 text-xs text-white/60">
          They will ask each question aloud. Your camera and microphone stay on for the viva.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {EXAMINERS.map((e) => {
            const active = e.id === selected.id;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelect(e)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-2xl border p-3 transition-all",
                  active
                    ? "border-white/60 bg-white/15"
                    : "border-white/10 bg-white/5 hover:bg-white/10",
                )}
              >
                <img
                  src={e.image}
                  alt={e.name}
                  className="h-20 w-20 rounded-full bg-white object-cover"
                />
                <div className="text-xs font-semibold text-white">{e.name}</div>
                <div className="text-[10px] text-white/55">{e.style}</div>
              </button>
            );
          })}
        </div>
        <Button className="mt-6" onClick={onStart}>
          Start viva with {selected.name}
        </Button>
      </div>
    </div>
  );
}

function fmt(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
