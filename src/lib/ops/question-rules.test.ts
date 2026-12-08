import { test } from "node:test";
import assert from "node:assert/strict";
import { validateQuestion, withType, isUsable, type QuestionDraft } from "./question-rules";
import { EXCEL_COLUMNS, rowsToQuestions, type ImportTarget } from "./question-excel";

const base: QuestionDraft = {
  subjectId: "s", bank: "practice", topicId: "t", chapterId: "c", type: "mcq", stem: "Q?",
  options: ["a", "b", "c"], correctIndexes: [0], explanation: "", bloomLevel: "apply", bloomLevels: ["apply"],
  difficulty: "easy", marks: 1, tags: [], published: true,
};
const errs = (d: Partial<QuestionDraft>) => validateQuestion({ ...base, ...d }, { bankRules: true }).errors;

test("MCQ single needs exactly 1 correct option", () => {
  assert.deepEqual(errs({}), []);
  assert.ok(errs({ correctIndexes: [] }).includes("Pick exactly 1 correct option"));
  assert.ok(errs({ correctIndexes: [0, 1] }).includes("Pick exactly 1 correct option"));
});

test("MCQ multiple needs at least 1 correct, but not all", () => {
  assert.deepEqual(errs({ type: "multi", correctIndexes: [0, 1] }), []);
  assert.ok(errs({ type: "multi", correctIndexes: [] }).includes("Pick at least 1 correct option"));
  assert.ok(errs({ type: "multi", correctIndexes: [0, 1, 2] }).includes("Not every option can be correct"));
});

test("MCQ takes 2 to 8 options", () => {
  assert.ok(errs({ options: ["a"] }).includes("Add at least 2 options"));
  assert.deepEqual(errs({ options: "abcdefgh".split("") }), []);
  assert.ok(errs({ options: "abcdefghi".split("") }).includes("No more than 8 options"));
});

test("options are duplicates only when text and picture both match", () => {
  assert.ok(errs({ options: ["a", "a", "b"] }).includes("Options A and B are the same"));
  assert.deepEqual(errs({ options: ["a", "a", "b"], optionMedia: ["x.png", "y.png", null] }), []);
  assert.deepEqual(errs({ options: ["", "", "b"], optionMedia: ["x.png", "y.png", null] }), []); // picture-only options
});

test("Text and Video answers need a model answer and take at most 20 tips", () => {
  for (const type of ["short", "video"] as const) {
    assert.ok(errs({ type, options: [] }).includes("Model answer is required"));
    assert.deepEqual(errs({ type, options: [], answerText: "A" }), []);
    const tips = Array.from({ length: 21 }, (_, i) => `tip ${i}`);
    assert.ok(errs({ type, options: [], answerText: "A", tips }).includes("No more than 20 tips"));
    assert.deepEqual(errs({ type, options: [], answerText: "A", tips: tips.slice(0, 20) }), []);
  }
});

test("BTL needs at least one level and no repeats; marks above 0", () => {
  assert.ok(errs({ bloomLevels: [], bloomLevel: undefined as never }).includes("Pick at least one BTL level"));
  assert.ok(errs({ bloomLevels: ["apply", "apply"] }).includes("BTL levels can't repeat"));
  assert.ok(errs({ marks: 0 }).includes("Marks must be more than 0"));
  assert.deepEqual(validateQuestion({ ...base, bloomLevels: ["create", "apply"] }).clean?.bloomLevels, ["apply", "create"]);
});

test("changing type drops the old type's fields", () => {
  const next = withType({ ...base, optionMedia: ["x", null, null] }, "video");
  assert.deepEqual(next.options, []);
  assert.equal(next.optionMedia, undefined);
  assert.equal(withType({ ...base, type: "short", answerText: "A", tips: ["t"] }, "mcq").answerText, undefined);
});

test("only published and active questions are usable", () => {
  assert.equal(isUsable({ published: true }), true);
  assert.equal(isUsable({ published: false }), false);
  assert.equal(isUsable({ published: true, active: false }), false);
});

// ----- Excel -----
const target: ImportTarget = { subjectId: "s", bank: "practice", chapterId: "c", topicId: "t", published: true };
const row = (v: Record<string, string | number>) => EXCEL_COLUMNS.map((c) => v[c] ?? "");
const good = { Questions: "ஒரு கேள்வி ∑?", "Response Type": "MCQ_MULTIPLE", "BTL Level": "2,3", Difficulty: "HARD", Marks: 2, "Option A": "x", "Option B": "y", "Option C": "z", "Correct Options": "A,C", Scoring: "PARTIAL" };
const run = (rows: Record<string, string | number>[], t = target) => rowsToQuestions([EXCEL_COLUMNS, ...rows.map(row)], t);

test("a valid Excel row becomes a question, text kept exactly", () => {
  const { drafts, errors } = run([good]);
  assert.deepEqual(errors, []);
  const q = drafts[0]!;
  assert.equal(q.stem, "ஒரு கேள்வி ∑?");
  assert.equal(q.type, "multi");
  assert.deepEqual(q.bloomLevels, ["understand", "apply"]);
  assert.deepEqual(q.correctIndexes, [0, 2]);
  assert.equal(q.marking, "partial");
  assert.equal(q.topicId, "t");
});

test("one bad row saves nothing and names the row", () => {
  const { drafts, errors } = run([good, { ...good, Marks: 0 }]);
  assert.equal(drafts.length, 0);
  assert.equal(errors[0]!.row, 3);
  assert.match(errors[0]!.reason, /Marks must be more than 0/);
});

test("Excel checks: correct option must be filled, BTL 1-6, difficulty, scoring", () => {
  assert.match(run([{ ...good, "Correct Options": "D" }]).errors[0]!.reason, /Correct option D is not a filled option/);
  assert.match(run([{ ...good, "BTL Level": "7" }]).errors[0]!.reason, /must be 1–6/);
  assert.match(run([{ ...good, Difficulty: "TOUGH" }]).errors[0]!.reason, /EASY, MEDIUM or HARD/);
  const single = { ...good, "Response Type": "MCQ_SINGLE", "Correct Options": "B" };
  assert.match(run([single]).errors[0]!.reason, /Scoring is only for MCQ_MULTIPLE/);
  // Scoring is ignored in the assessment bank.
  assert.deepEqual(run([single], { ...target, bank: "assessment" }).errors, []);
});

test("Excel VIDEO and TEXT rows need an Answer", () => {
  const text = { Questions: "Explain", "Response Type": "TEXT", "BTL Level": "1", Difficulty: "EASY", Marks: 1 };
  assert.match(run([text]).errors[0]!.reason, /Model answer is required/);
  assert.equal(run([{ ...text, "Response Type": "VIDEO", Answer: "A", Tips: "one\ntwo" }]).drafts[0]!.tips?.length, 2);
});

test("Excel import takes at most 500 rows", () => {
  assert.deepEqual(run(Array.from({ length: 500 }, () => good)).errors, []);
  assert.match(run(Array.from({ length: 501 }, () => good)).errors[0]!.reason, /limit is 500/);
});

test("a bucket used by a published assessment is locked for import", async () => {
  const { bucketLockedBy } = await import("./question-excel");
  const using = { title: "Mid-term", mode: "buckets", setBuckets: [{ bucketId: "b1" }] };
  assert.equal(bucketLockedBy("b1", [{ ...using, published: true }]), "Mid-term");
  assert.equal(bucketLockedBy("b1", [{ ...using, published: false }]), null);
  assert.equal(bucketLockedBy("b2", [{ ...using, published: true }]), null);
});
