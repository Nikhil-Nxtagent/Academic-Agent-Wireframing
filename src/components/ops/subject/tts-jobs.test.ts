/// <reference types="bun" />
import { afterAll, test, expect, mock } from "bun:test";
import type { QuestionItem } from "@/data/mockStore";

mock.module("@/assets/tts-sample.wav?url", () => ({ default: "/sample.wav" }));
const { generateTts, setTtsSource, isTtsInFlight } = await import("./tts-jobs");
const originalWindow = globalThis.window;
const originalAudio = globalThis.Audio;
let loads = 0;
let fail = false;
const timers = new Set<ReturnType<typeof setTimeout>>();
// Keep timeout vs metadata ordering realistic while making the job's delays short.
globalThis.window = {
  setTimeout: (fn: () => void, ms: number) => {
    const timer = setTimeout(() => { timers.delete(timer); fn(); }, ms >= 5000 ? 80 : 1);
    timers.add(timer);
    return timer;
  },
  clearTimeout: (t: ReturnType<typeof setTimeout>) => { clearTimeout(t); timers.delete(t); },
} as unknown as Window & typeof globalThis;
class TestAudio {
  preload = ""; duration = 1; onloadedmetadata?: () => void; onerror?: () => void;
  set src(_url: string) { loads++; setTimeout(() => fail ? this.onerror?.() : this.onloadedmetadata?.(), 2); }
}
globalThis.Audio = TestAudio as unknown as typeof Audio;
const q = (id: string): QuestionItem => ({ id, stem: "The question", subjectId: "s", type: "mcq", options: ["a", "b"], correctIndexes: [0], explanation: "", bloomLevel: "remember", difficulty: "easy", marks: 1, tags: [], published: true });
const finished = async (id: string) => { for (let i = 0; i < 200 && isTtsInFlight(id); i++) await new Promise((r) => setTimeout(r, 5)); expect(isTtsInFlight(id)).toBe(false); };

test("queued → processing → completed; regeneration gets a new URL; clones get their own URL", async () => {
  let current = q("a");
  const states: string[] = [];
  setTtsSource(() => [current]);
  const update = (_id: string, patch: Partial<QuestionItem>) => { if (patch.ttsStatus) states.push(patch.ttsStatus); current = { ...current, ...patch }; };
  generateTts(current, update);
  await finished("a");
  expect(states).toEqual(["queued", "generating", "ready"]);
  const firstUrl = current.ttsUrl;
  generateTts(current, update, "manual");
  await finished("a");
  expect(current.ttsUrl).not.toBe(firstUrl);
  current = { ...q("clone"), ttsText: "The question" };
  generateTts(current, update);
  await finished("clone");
  expect(current.ttsUrl).toContain("#clone-v1");
});
test("three failed tries leave Failed until an explicit retry", async () => {
  loads = 0; fail = true;
  let current = q("fail");
  setTtsSource(() => [current]);
  const update = (_id: string, patch: Partial<QuestionItem>) => { current = { ...current, ...patch }; };
  generateTts(current, update);
  await finished("fail");
  expect(loads).toBe(3);
  expect(current.ttsStatus).toBe("failed");
  await new Promise((r) => setTimeout(r, 15));
  expect(loads).toBe(3);
  fail = false;
  generateTts(current, update, "failed");
  await finished("fail");
  expect(current.ttsStatus).toBe("ready");
});
test("text changed mid-generation discards the older result", async () => {
  let current = q("edited");
  const accepted: string[] = [];
  setTtsSource(() => [current]);
  const update = (_id: string, patch: Partial<QuestionItem>) => {
    if (patch.ttsStatus === "ready") accepted.push(patch.ttsSourceText ?? "");
    current = { ...current, ...patch };
  };
  generateTts(current, update);
  current = { ...current, ttsText: "New spoken text", ttsUrl: "", ttsStatus: "not_generated" };
  await finished("edited");
  expect(accepted).toEqual(["New spoken text"]);
  expect(current.ttsSourceText).toBe("New spoken text");
});
afterAll(() => {
  globalThis.window = originalWindow;
  globalThis.Audio = originalAudio;
  for (const t of timers) clearTimeout(t);
  setTtsSource(() => []);
});
