import { test } from "node:test";
import assert from "node:assert/strict";
import { freshAttempts, freshFirst, generatePaper, upsertSeen, type PaperQ, type PaperSet, type PaperSource } from "./generate-paper";

const q = (id: string, extra: Partial<PaperQ> = {}): PaperQ =>
  ({ id, difficulty: "easy", type: "mcq", bloomLevel: "remember", chapterId: "c1", topicId: "t1", ...extra }) as PaperQ;
const A = ["a1", "a2", "a3", "a4", "a5", "a6"].map((id) => q(id));
const B = ["b1", "b2", "b3", "b4"].map((id) => q(id));
const C = ["c1", "c2", "c3", "c4"].map((id) => q(id));
const library = [
  { id: "A", name: "Alpha", questionIds: A.map((x) => x.id) },
  { id: "B", name: "Beta", questionIds: B.map((x) => x.id) },
  { id: "C", name: "Gamma", questionIds: C.map((x) => x.id) },
];
const src = (over: Partial<PaperSource<PaperQ>> = {}): PaperSource<PaperQ> => ({ bank: "assessment", eligible: [...A, ...B, ...C], library, ...over });
// A at 1–2 by flow, B pinned as a block at 3–4, C flows into 5–6; a1 is pinned at position 1.
const set = (over: Partial<PaperSet> = {}): PaperSet => ({
  id: "s1", mode: "buckets", totalQuestions: 6,
  setBuckets: [{ bucketId: "A", gives: 2 }, { bucketId: "B", gives: 2, pinnedPosition: 3 }, { bucketId: "C", gives: 2 }],
  questionPins: [{ bucketId: "A", questionId: "a1", position: 1 }],
  shuffleMode: "none",
  ...over,
});
const many = (s: PaperSet, source = src()) => Array.from({ length: 40 }, () => generatePaper(s, "stu", source)!);

test("order: pinned question, pinned bucket's block, then the other buckets in bucket order", () => {
  for (const paper of many(set())) {
    assert.deepEqual(paper.map((p) => p.bucketId), ["A", "A", "B", "B", "C", "C"]);
    assert.deepEqual(paper.map((p) => p.position), [1, 2, 3, 4, 5, 6]);
    assert.equal(paper[0]!.question.id, "a1");
    assert.deepEqual(paper.map((p) => p.isPinned), [true, false, false, false, false, false]);
    assert.equal(new Set(paper.map((p) => p.question.id)).size, 6, "no question twice");
  }
});

test("shuffle Within buckets: each bucket keeps its own positions; the pinned question stays", () => {
  for (const paper of many(set({ shuffleMode: "within" }))) {
    assert.deepEqual(paper.map((p) => p.bucketId), ["A", "A", "B", "B", "C", "C"]);
    assert.equal(paper[0]!.question.id, "a1");
  }
});

test("shuffle All: unpinned buckets mix across free positions; the pinned block and pinned question don't move", () => {
  const papers = many(set({ shuffleMode: "all" }));
  for (const paper of papers) {
    assert.equal(paper[0]!.question.id, "a1");
    assert.deepEqual([paper[2]!.bucketId, paper[3]!.bucketId], ["B", "B"]);
    assert.deepEqual(paper.map((p) => p.bucketId).sort(), ["A", "A", "B", "B", "C", "C"]);
  }
  assert.ok(papers.some((p) => p[1]!.bucketId === "C"), "A and C trade free positions");
});

test("avoid repeats: unseen first, then seen longest ago, per bucket", () => {
  const seen = { a2: 100, a3: 200, a4: 300, a5: 400, b1: 50, b2: 60, b3: 70 };
  for (const paper of many(set({ avoidRepeat: true }), src({ seen }))) {
    const ids = paper.map((p) => p.question.id);
    assert.deepEqual(ids.slice(0, 2), ["a1", "a6"], "the pinned question is always shown; a6 is the only unseen one");
    assert.deepEqual(ids.slice(2, 4).sort(), ["b1", "b4"], "unseen b4, then b1 seen longest ago");
  }
  assert.deepEqual(freshFirst(A, { a1: 3, a2: 1, a3: 2, a4: 9, a5: 8, a6: 7 }).map((x) => x.id), ["a2", "a3", "a1", "a6", "a5", "a4"]);
});

test("avoid repeats OFF ignores the history", () => {
  const seen = Object.fromEntries(B.slice(0, 2).map((x) => [x.id, 1]));
  const papers = many(set(), src({ seen }));
  assert.ok(papers.some((p) => ["b1", "b2"].includes(p[2]!.question.id)));
});

test("seen history: per student per set, pinned questions never counted, newest time kept", () => {
  let rows = upsertSeen([], "stu", "s1", [{ id: "a1", isPinned: true }, { id: "a2" }], 10);
  assert.deepEqual(rows.map((r) => r.questionId), ["a2"]);
  rows = upsertSeen(rows, "stu", "s1", [{ id: "a2" }, { id: "a3" }], 20);
  rows = upsertSeen(rows, "other", "s1", [{ id: "a2" }], 30);
  rows = upsertSeen(rows, "stu", "s2", [{ id: "a2" }], 40);
  const mine = rows.filter((r) => r.studentId === "stu" && r.setId === "s1");
  assert.deepEqual(mine.map((r) => [r.questionId, r.lastSeenAt]), [["a2", 20], ["a3", 20]]);
  assert.equal(rows.length, 4);
});

test("Pick from bank: None keeps pick order; unseen picks come first when avoiding repeats", () => {
  const picks: PaperSet = { id: "s2", mode: "manual", totalQuestions: 3, questionIds: ["a4", "a1", "a3", "a2", "zz"], shuffleMode: "none", avoidRepeat: true };
  const paper = generatePaper(picks, "stu", src({ seen: { a4: 5 } }))!;
  assert.deepEqual(paper.map((p) => p.question.id), ["a1", "a3", "a2"]);
  assert.deepEqual(paper.map((p) => p.bucketId), [null, null, null]);
  assert.equal(generatePaper({ ...picks, totalQuestions: 5 }, "stu", src()), null);
});

test("Auto: counts per chapter are met and tagged with the chapter", () => {
  const eligible = [...A, ...B.map((x) => ({ ...x, chapterId: "c2" }))];
  const auto: PaperSet = { id: "s3", totalQuestions: 5, bucketCounts: { c1: 3, c2: 2 }, shuffleMode: "none" };
  const paper = generatePaper(auto, "stu", src({ eligible }))!;
  assert.deepEqual(paper.map((p) => p.bucketId), ["c1", "c1", "c1", "c2", "c2"]);
});

test("fully fresh attempts = smallest pool ÷ gives, else pool ÷ total", () => {
  assert.equal(freshAttempts(set(), src()), 2); // A 6÷2, B 4÷2, C 4÷2
  assert.equal(freshAttempts({ totalQuestions: 4, bucketCounts: { c1: 4 } }, src()), 3); // 14 ÷ 4
  assert.equal(freshAttempts({ mode: "manual", totalQuestions: 2, questionIds: ["a1", "a2", "a3", "a4", "a5"] }, src()), 2);
});
