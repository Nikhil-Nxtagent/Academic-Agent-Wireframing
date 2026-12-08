import { test } from "node:test";
import assert from "node:assert/strict";
import type { QuestionItem } from "@/data/mockStore";
import { ZERO_BTL } from "@/lib/ops/buckets";
import { btlAvailability, checkPaper } from "./paper-check";
import { isSpoken } from "./question-io";

const pool: QuestionItem[] = [
  { id: "written", subjectId: "subject", chapterId: "chapter", type: "mcq", stem: "Written question", options: ["A", "B"], correctIndexes: [0], explanation: "", bloomLevel: "remember", difficulty: "easy", marks: 1, tags: [], published: true },
  { id: "voice", subjectId: "subject", chapterId: "chapter", type: "voice", stem: "Spoken question", options: [], correctIndexes: [], explanation: "", bloomLevel: "understand", difficulty: "medium", marks: 1, tags: [], published: true },
  { id: "hidden", subjectId: "subject", chapterId: "chapter", type: "voice", stem: "Hidden question", options: [], correctIndexes: [], explanation: "", bloomLevel: "create", difficulty: "hard", marks: 1, tags: [], published: false },
];
const bucketOf = (q: QuestionItem) => q.chapterId;
const paper = { totalQuestions: 1, bucketCounts: { chapter: 1 }, btlMode: "counts" as const, btlCounts: { ...ZERO_BTL, understand: 1 } };

test("BTL availability counts only selected published questions", () => {
  assert.deepEqual(btlAvailability(pool, ["chapter"], bucketOf), { ...ZERO_BTL, remember: 1, understand: 1 });
  assert.deepEqual(btlAvailability(pool, ["other"], bucketOf), ZERO_BTL);
});
test("Viva BTL availability counts spoken questions only", () => {
  const spoken = pool.filter(isSpoken);
  assert.deepEqual(btlAvailability(spoken, ["chapter"], bucketOf), { ...ZERO_BTL, understand: 1 });
  assert.deepEqual(checkPaper(paper, spoken, bucketOf, "chapter", (id) => id), []);
});
test("unpublishing a required BTL question invalidates the saved paper", () => {
  assert.deepEqual(checkPaper(paper, pool, bucketOf, "chapter", (id) => id), []);
  const unpublished = pool.map((q) => q.id === "voice" ? { ...q, published: false } : q);
  assert.ok(checkPaper(paper, unpublished, bucketOf, "chapter", (id) => id).includes("Only 0 BTL-2 questions in the selected chapters; 1 needed."));
});
test("Adaptive ignores bucket, difficulty and BTL splits", () => {
  assert.deepEqual(checkPaper({ ...paper, adaptive: true, btlCounts: { ...ZERO_BTL, create: 5 } }, pool, bucketOf, "chapter", (id) => id), []);
});