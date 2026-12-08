import sampleWav from "@/assets/tts-sample.wav?url";
import type { QuestionItem } from "@/data/mockStore";
import { spokenTextOf, ttsStatusOf, ttsTextProblem } from "@/lib/ops/tts";

export type TtsReason = "edited" | "failed" | "manual";
type Update = (id: string, patch: Partial<QuestionItem>, auditDetail?: string) => void;

/** Jobs live outside React, so they finish after the admin leaves. One job per question at a time. */
interface Job { q: QuestionItem; update: Update; reason?: TtsReason; current?: () => QuestionItem | undefined }
const jobs = new Map<string, Job>();
const queue: string[] = [];
let running = 0;
const MAX_PARALLEL = 3;
const MAX_TRIES = 3;

/** Latest questions, so a job can tell whether the spoken text changed while it ran. */
let source: () => QuestionItem[] = () => [];
export const setTtsSource = (fn: () => QuestionItem[]) => { source = fn; };
const latest = (id: string) => source().find((q) => q.id === id);

export const isTtsInFlight = (id: string) => jobs.has(id);

function audioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const a = new Audio();
    const done = (v: number) => { window.clearTimeout(timer); resolve(v); };
    const timer = window.setTimeout(() => done(0), 5000);
    a.preload = "metadata";
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => done(0);
    a.src = url;
  });
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s);

/**
 * Mock TTS. Queued → Processing → Completed / Failed.
 * Reads the read-aloud text, else the question text. A failed try is retried a few times, then the
 * question stays Failed until someone retries it. Old audio stays until the new one is ready, and
 * every completed job gets a new link.
 */
export function generateTts(q: QuestionItem, update: Update, reason?: TtsReason, current?: () => QuestionItem | undefined) {
  if (jobs.has(q.id)) return;
  jobs.set(q.id, {
    q, update, current,
    reason: reason ?? ((q.ttsVersion ?? 0) > 0 || ttsStatusOf(q) === "failed" ? "manual" : undefined),
  });
  update(q.id, { ttsStatus: "queued", ttsError: undefined });
  queue.push(q.id);
  pump();
}

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const id = queue.shift();
    if (!id) return;
    running++;
    void run(id).finally(() => {
      running--;
      jobs.delete(id);
      pump();
    });
  }
}

async function run(id: string) {
  const job = jobs.get(id);
  if (!job) return;
  for (let round = 0; round < 5; round++) {
    const q = (job.current ? job.current() : latest(id)) ?? job.q;
    const text = spokenTextOf(q);
    job.update(id, { ttsStatus: "generating", ttsError: undefined, ttsNeedsRegeneration: false });
    // Text that can't be spoken fails at once; a clip that doesn't load is retried.
    let error = ttsTextProblem(text);
    await wait(800 + Math.random() * 900);
    if (!error) {
      error = "Audio did not load";
      for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
        try {
          if ((await audioDuration(sampleWav)) > 0) { error = null; break; }
        } catch {
          error = "Audio did not load";
        }
        if (attempt < MAX_TRIES) await wait(500 * attempt);
      }
    }
    // The spoken text changed while this ran: drop the older result and read the new text.
    const now = job.current ? job.current() : latest(id);
    if (now && spokenTextOf(now) !== text) continue;
    if (error) {
      job.update(id, { ttsStatus: "failed", ttsError: error }, `Audio failed (reason: ${error}) — ${short(q.stem)}`);
      return;
    }
    const version = ((now ?? q).ttsVersion ?? 0) + 1;
    job.update(
      id,
      { ttsStatus: "ready", ttsUrl: `${sampleWav}#${id}-v${version}`, ttsError: undefined, ttsVersion: version, ttsSourceText: text },
      job.reason ? `Audio regenerated (reason: ${job.reason}) — ${short(q.stem)}` : `Audio generated — ${short(q.stem)}`,
    );
    return;
  }
  job.update(id, { ttsStatus: "failed", ttsError: "The text kept changing; try again" });
}
