import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assessmentFieldErrors, filterPool, fmtMarks, markingOf, pickErrors, pickRandom, practiceFieldErrors,
  scoreOptions, shuffleModeOf, shuffleSlots, totalMarksOf, windowState,
} from "./set-rules";

const multi = { correct: [0, 1, 3], marks: 3 };

test("exactly the correct set earns the marks", () => {
  assert.deepEqual(scoreOptions({ ...multi, picked: [3, 0, 1], marking: "full" }), { earned: 3, state: "correct" });
  assert.equal(scoreOptions({ ...multi, picked: [0, 1, 3], marking: "partial" }).earned, 3);
});

test("any wrong option is wrong: 0 in practice, minus negative marking in assessments", () => {
  assert.equal(scoreOptions({ ...multi, picked: [0, 1, 2], marking: "partial" }).earned, 0);
  assert.equal(scoreOptions({ ...multi, picked: [0, 2], marking: "partial", negative: 0.25 }).earned, -0.25);
  assert.equal(scoreOptions({ correct: [1], marks: 2, picked: [0], negative: 0.5 }).earned, -0.5);
});

test("partial = marks × correct picked ÷ total correct, kept as a fraction", () => {
  assert.equal(scoreOptions({ ...multi, picked: [0, 1], marking: "partial" }).earned, 2);
  const third = scoreOptions({ correct: [0, 1, 2], marks: 1, picked: [0], marking: "partial" }).earned;
  assert.equal(third, 1 / 3);
  assert.equal(fmtMarks(third), "0.33");
});

test("full mode: partly correct with no wrong pick = 0 and no negative", () => {
  assert.deepEqual(scoreOptions({ ...multi, picked: [0, 1], marking: "full", negative: 1 }), { earned: 0, state: "partial" });
  assert.equal(scoreOptions({ ...multi, picked: [0], negative: 1 }).earned, 0);
});

test("unanswered = 0, never negative", () => {
  assert.equal(scoreOptions({ ...multi, picked: [], negative: 1 }).earned, 0);
  assert.equal(scoreOptions({ ...multi, picked: undefined, negative: 1 }).earned, 0);
});

test("single answer / true-false: right = marks, wrong = 0", () => {
  assert.equal(scoreOptions({ correct: [1], marks: 2, picked: [1] }).earned, 2);
  assert.equal(scoreOptions({ correct: [1], marks: 2, picked: [0] }).earned, 0);
});

test("only a practice question may override the set's marking; default is full", () => {
  assert.equal(markingOf("practice", "full", "partial"), "partial");
  assert.equal(markingOf("practice", "partial", "set"), "partial");
  assert.equal(markingOf("assessment", "full", "partial"), "full");
  assert.equal(markingOf("assessment", undefined, undefined), "full");
});

const bank = [
  { id: "a", chapterId: "c1", topicId: "t1", difficulty: "easy", bloomLevels: ["remember", "apply"], published: true },
  { id: "b", chapterId: "c1", topicId: "t2", difficulty: "medium", bloomLevels: ["understand"], published: true },
  { id: "c", chapterId: "c2", topicId: "t3", difficulty: "medium", bloomLevels: ["apply"], published: true },
  { id: "d", chapterId: "c3", topicId: "t4", difficulty: "hard", bloomLevels: ["create"], published: false },
];
const ids = (f: Parameters<typeof filterPool>[0]) => filterPool(f, bank).map((q) => q.id).join("");

test("filters: chapter OR topic, empty = whole subject", () => {
  assert.equal(ids({}), "abcd");
  assert.equal(ids({ filterChapterIds: ["c1"], filterTopicIds: ["t3"] }), "abc");
  assert.equal(ids({ filterTopicIds: ["t2"] }), "b");
});

test("filters: no difficulty = any, Medium = Medium only; BTL matches any chosen level", () => {
  assert.equal(ids({ filterDifficulty: "medium" }), "bc");
  assert.equal(ids({ filterBtl: ["apply", "create"] }), "acd");
});

test("practice ranges: title 3-150, BTL required, total 1-100, time 0-600, retakes 0-100", () => {
  const ok = { title: "Set", filterBtl: ["apply"], totalQuestions: 100, timeLimitMinutes: 600, retakes: 100 };
  assert.deepEqual(practiceFieldErrors(ok, true), []);
  assert.deepEqual(practiceFieldErrors({ ...ok, timeLimitMinutes: 0, retakes: 0, totalQuestions: 1 }, true), []);
  assert.equal(practiceFieldErrors({ ...ok, title: "ab" }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, title: "x".repeat(151) }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, filterBtl: [] }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, totalQuestions: 101 }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, totalQuestions: 0 }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, timeLimitMinutes: 601 }, true).length, 1);
  assert.equal(practiceFieldErrors({ ...ok, retakes: 101 }, true).length, 1);
});

test("assessment ranges: total 1-500, pass 0-100, time 1-1440, attempts 1-100, close after open", () => {
  const ok = { title: "Mid-term", totalQuestions: 500, passMark: 100, negativeMarking: 0, durationMinutes: 1440, attemptsAllowed: 100 };
  assert.deepEqual(assessmentFieldErrors(ok, true), []);
  assert.deepEqual(assessmentFieldErrors({ ...ok, opensOn: "2026-12-10" }, true), []);
  assert.deepEqual(assessmentFieldErrors({ ...ok, closesOn: "2026-12-10" }, true), []);
  assert.equal(assessmentFieldErrors({ ...ok, title: " " }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, totalQuestions: 501 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, passMark: 101 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, negativeMarking: -1 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, durationMinutes: 0 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, durationMinutes: 1441 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, attemptsAllowed: 0 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, attemptsAllowed: 101 }, true).length, 1);
  assert.equal(assessmentFieldErrors({ ...ok, opensOn: "2026-12-10", closesOn: "2026-12-10" }, true).length, 1);
});

test("one date alone = open from / open until", () => {
  assert.equal(windowState("2026-12-10", undefined, "2026-12-09"), "not_open");
  assert.equal(windowState("2026-12-10", undefined, "2030-01-01"), "open");
  assert.equal(windowState(undefined, "2026-12-10", "2026-12-11"), "closed");
  assert.equal(windowState(undefined, "2026-12-10", "2020-01-01"), "open");
  assert.equal(windowState(undefined, undefined, "2026-12-11"), "open");
});

test("pick from bank: picks ≥ total; each pick published, active and in the filters", () => {
  assert.deepEqual(pickErrors(["a", "b"], 2, bank, {}), []);
  assert.match(pickErrors(["a"], 2, bank, {}).join(), /Pick at least 2 questions; 1 picked\./);
  assert.match(pickErrors(["a", "d"], 2, bank, {}).join(), /not published/);
  assert.match(pickErrors(["a", "c"], 2, bank, { filterChapterIds: ["c1"] }).join(), /outside the filters/);
  assert.match(pickErrors(["a", "zz"], 2, bank, {}).join(), /no longer in the bank/);
});

test("extras are drawn at random: a paper takes exactly the total, unseen first", () => {
  const items = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
  assert.equal(pickRandom(items, 3).length, 3);
  assert.deepEqual(pickRandom(items, 3, new Set(["a", "b"])).map((x) => x.id), ["c", "d", "e"]);
  assert.equal(pickRandom(items, 9).length, 5);
});

test("total marks = sum of the paper; a pool with mixed marks is refused", () => {
  const two = [{ marks: 2 }, { marks: 2 }];
  assert.equal(totalMarksOf([{ where: "A", count: 6, pool: two }, { where: "B", count: 4, pool: [{ marks: 1 }] }]).total, 16);
  const bad = totalMarksOf([{ where: "Bucket A", count: 6, pool: [{ marks: 1 }, { marks: 2 }] }]);
  assert.equal(bad.total, null);
  assert.match(bad.errors[0]!, /Bucket A carry different marks \(1, 2\)/);
});

test("shuffle mode: default none; within only in Buckets mode; pins never move", () => {
  assert.equal(shuffleModeOf({ shuffleMode: "none" }), "none");
  assert.equal(shuffleModeOf({ shuffleMode: "within", mode: "auto" }), "none");
  assert.equal(shuffleModeOf({ shuffleMode: "within", mode: "buckets" }), "within");
  const slots = [
    { bucketId: "A", kind: "pin" }, { bucketId: "A", kind: "flow" }, { bucketId: "A", kind: "flow" },
    { bucketId: "B", kind: "flow" }, { bucketId: "B", kind: "flow" },
  ];
  const paper = ["a1", "a2", "a3", "b1", "b2"];
  assert.deepEqual(shuffleSlots(paper, slots, "none"), paper);
  for (let i = 0; i < 20; i++) {
    const w = shuffleSlots(paper, slots, "within");
    assert.equal(w[0], "a1");
    assert.deepEqual([...w.slice(1, 3)].sort(), ["a2", "a3"]);
    assert.deepEqual([...w.slice(3)].sort(), ["b1", "b2"]);
    const all = shuffleSlots(paper, slots, "all");
    assert.equal(all[0], "a1");
    assert.deepEqual([...all].sort(), [...paper].sort());
  }
});
