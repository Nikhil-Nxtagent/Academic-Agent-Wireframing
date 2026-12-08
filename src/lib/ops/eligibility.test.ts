import { test } from "node:test";
import assert from "node:assert/strict";
import type { QuestionItem } from "@/data/mockStore";
import { checkEligibility, type EligSet, type EligSource } from "./eligibility";
import { audioAfterEdit, audioLight, audioRequiredFor, hasAudio, spokenTextOf, ttsTargets } from "./tts";

const q = (id: string, patch: Partial<QuestionItem> = {}): QuestionItem => ({
  id, subjectId: "s", bank: "assessment", chapterId: "c", topicId: "t", type: "mcq", stem: id,
  difficulty: "easy", bloomLevel: "remember", options: ["a", "b"], correctIndexes: [0], explanation: "",
  marks: 1, tags: [], published: true, active: true, ...patch,
});
const source = (questions: QuestionItem[], patch: Partial<EligSource> = {}): EligSource => ({
  bank: "assessment", questions, library: [], label: "chapter", nameOf: (id) => id, ...patch,
});
const set = (patch: Partial<EligSet> = {}): EligSet => ({ mode: "manual", totalQuestions: 1, questionIds: ["a", "b"], ...patch });
const ready = (id: string, patch: Partial<QuestionItem> = {}) => q(id, { ttsStatus: "ready", ttsUrl: `/${id}.wav`, ...patch });

test("read aloud reads the read-aloud text only, else the question text", () => {
  assert.equal(spokenTextOf(q("a", { stem: "Question", ttsText: "Read this", answer: "Never read the answer" })), "Read this");
  assert.equal(spokenTextOf(q("a", { stem: "Question", ttsText: " " })), "Question");
});
test("question text edits preserve audio when read-aloud text is present", () => {
  const before = ready("a", { ttsText: "Unchanged audio text" });
  assert.equal(audioAfterEdit(before, { ...before, stem: "New visual question" }).ttsUrl, "/a.wav");
});
test("read-aloud edits clear audio and question-text edits clear it when no read-aloud", () => {
  const before = ready("a");
  assert.equal(audioAfterEdit(before, { ...before, stem: "New text" }).ttsStatus, "not_generated");
  assert.equal(audioAfterEdit(before, { ...before, ttsText: "Read this" }).ttsUrl, "");
});
test("other edits retain completed audio", () => {
  const before = ready("a");
  assert.equal(audioAfterEdit(before, { ...before, marks: 2, difficulty: "hard", explanation: "Changed answer" }).ttsUrl, "/a.wav");
});
test("assessments always require audio; practice only when Audio required is on", () => {
  assert.equal(audioRequiredFor({}, "assessment"), true);
  assert.equal(audioRequiredFor({}, "practice"), false);
  assert.equal(audioRequiredFor({ audioRequired: true }, "practice"), true);
});
test("audio light green only when every pool question completed with a URL; red X/Y otherwise; grey when off", () => {
  assert.deepEqual(audioLight([ready("a"), q("b")], true), { state: "not_ready", ready: 1, total: 2 });
  assert.equal(audioLight([ready("a"), ready("b")], true).state, "ready");
  assert.equal(audioLight([q("a")], false).state, "not_checked");
  assert.equal(audioLight([], true).state, "not_ready");
  assert.equal(hasAudio(q("a", { ttsStatus: "ready", ttsUrl: "" })), false);
});
test("all extras in Pick pool require audio, not just enough for total", () => {
  const r = checkEligibility(set(), source([ready("a"), q("b")]));
  assert.equal(r.enough, true);
  assert.equal(r.audio.total, 2);
  assert.equal(r.reasons.some((r) => r.includes("1 of 2 questions have audio")), true);
});
test("only published active filtered questions count", () => {
  const r = checkEligibility(set({ mode: "auto", totalQuestions: 2, filterDifficulty: "easy" }), source([
    ready("a"), ready("b", { published: false }), ready("c", { active: false }), ready("d", { difficulty: "hard" }),
  ]));
  assert.equal(r.matching, 1);
  assert.equal(r.enough, false);
  assert.equal(r.reasons.some((r) => r.includes("1 published question match")), true);
});
test("Pick checks every id and at least total; duplicate ids never count twice", () => {
  const r = checkEligibility(set({ totalQuestions: 3, questionIds: ["a", "a", "gone"] }), source([ready("a")]));
  assert.equal(r.pool.length, 1);
  assert.equal(r.reasons.some((r) => r.includes("more than once")), true);
  assert.equal(r.reasons.some((r) => r.includes("no longer in the bank")), true);
});
test("mixed marks block publishing, including practice", () => {
  const r = checkEligibility(set({ audioRequired: false }), source([ready("a"), ready("b", { marks: 2 })], { bank: "practice" }));
  assert.equal(r.mixedMarks.length, 1);
  assert.equal(r.reasons.some((r) => r.includes("different marks (1, 2)")), true);
});
test("named bucket pool vs gives names its shortfall and counts sum must equal total", () => {
  const r = checkEligibility(set({ mode: "buckets", totalQuestions: 3, setBuckets: [{ bucketId: "A", gives: 2 }] }), source([ready("a")], { library: [{ id: "A", name: "Alpha", questionIds: ["a"] }] }));
  assert.deepEqual(r.buckets[0], { id: "A", name: "Alpha", pool: 1, gives: 2, short: 1 });
  assert.equal(r.reasons.some((r) => r.includes("Bucket counts add up to 2; the total is 3")), true);
});
test("Buckets needs at least one attachment", () => {
  const r = checkEligibility(set({ mode: "buckets" }), source([ready("a")]));
  assert.equal(r.reasons.includes("Attach at least one bucket."), true);
});
test("bucket rule overlaps require enough distinct questions for all gives", () => {
  const r = checkEligibility(set({ mode: "buckets", totalQuestions: 4, setBuckets: [
    { bucketId: "A", gives: 2, rule: { difficulty: "easy" } }, { bucketId: "B", gives: 2, rule: { difficulty: "easy" } },
  ] }), source([ready("a"), ready("b"), ready("c")], { library: [{ id: "A", name: "A", questionIds: [] }, { id: "B", name: "B", questionIds: [] }] }));
  assert.equal(r.overlaps.length, 1);
  assert.equal(r.reasons.includes("Only 3 different questions can be drawn across the buckets; 4 needed."), true);
});
test("pins must remain in pool and bucket blocks must fit positions", () => {
  const r = checkEligibility(set({ mode: "buckets", totalQuestions: 1, setBuckets: [{ bucketId: "A", gives: 1, pinnedPosition: 2 }], questionPins: [{ bucketId: "A", questionId: "gone", position: 1 }] }), source([ready("a")], { library: [{ id: "A", name: "Alpha", questionIds: ["a"] }] }));
  assert.equal(r.reasons.some((r) => r.includes("not in Alpha's pool")), true);
  assert.equal(r.reasons.some((r) => r.includes("positions 2–2; the paper has 1")), true);
});
test("future save values are checked: narrower filters and edited picks change eligibility", () => {
  const qs = [ready("a"), ready("b", { difficulty: "hard" })];
  assert.deepEqual(checkEligibility(set(), source(qs)).reasons, []);
  assert.equal(checkEligibility(set({ filterDifficulty: "easy" }), source(qs)).reasons.some((r) => r.includes("outside the filters")), true);
});
test("all-mode targets include ordinary assessment questions and named-bucket extras", () => {
  const qs = [q("a"), q("b"), q("c", { published: false })];
  const lib = [{ id: "A", name: "A", questionIds: ["a"] }];
  assert.equal(ttsTargets({ subjectId: "s", mode: "auto" }, qs, "assessment").length, 2);
  assert.deepEqual(ttsTargets({ subjectId: "s", mode: "buckets", setBuckets: [{ bucketId: "A", gives: 1, rule: { difficulty: "easy" } }] }, qs, "assessment", lib).map((q) => q.id), ["a", "b"]);
  assert.deepEqual(ttsTargets({ subjectId: "s", mode: "manual", questionIds: ["a"] }, qs, "assessment").map((q) => q.id), ["a"]);
});
test("custom mode has its own pool and also requires audio when the switch is on", () => {
  const r = checkEligibility(set({ mode: "custom", audioRequired: true, customQuestions: [q("own")] }), source([], { bank: "practice" }));
  assert.equal(r.total, 1);
  assert.equal(r.pool[0]?.id, "own");
  assert.equal(r.reasons.some((r) => r.includes("0 of 1 questions have audio")), true);
});

test("adaptive publication still needs published active matches for the stated total", () => {
  const r = checkEligibility(set({ mode: "auto", adaptive: true, totalQuestions: 10 }), source([ready("a"), ready("b"), ready("c"), ready("d")]));
  assert.equal(r.total, 10);
  assert.equal(r.enough, false);
  assert.equal(r.reasons.some((reason) => reason.includes("4 published questions match the filters; 10 needed")), true);
});

test("spoken-text changes schedule fresh audio even after a failed generation", () => {
  const before = q("a", { ttsStatus: "failed", ttsError: "Could not generate" });
  const patch = audioAfterEdit(before, { ...before, ttsText: "New readable text" });
  assert.equal(patch.ttsNeedsRegeneration, true);
  assert.equal(patch.ttsStatus, "not_generated");
});
