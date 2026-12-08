import { test } from "node:test";
import assert from "node:assert/strict";
import type { OpsAssessment, OpsPracticeSet, QuestionItem } from "@/data/mockStore";
import { capturePublication, editTransitionErrors, freezePublishedAssessments, preparePublicationTransition, type EditLockData } from "./edit-locks";
import { frozenQuestions } from "./published-pool";
import { ctxFor } from "./set-buckets";
import { generatePaper } from "./generate-paper";

const q = (id: string, patch: Partial<QuestionItem> = {}): QuestionItem => ({ id, subjectId: "s", bank: "assessment", chapterId: "c", topicId: "t", type: "mcq", stem: id, options: ["a", "b"], correctIndexes: [0], explanation: "", difficulty: "easy", bloomLevel: "remember", marks: 1, tags: [], published: true, active: true, ttsStatus: "ready", ttsUrl: "/audio.wav", ...patch });
const assessment = (patch: Partial<OpsAssessment> = {}): OpsAssessment => ({ id: "a", subjectId: "s", title: "Exam X", chapterIds: [], totalQuestions: 1, durationMinutes: 30, opensOn: "", closesOn: "", attemptsAllowed: 1, published: true, mode: "auto", shuffleMode: "none", bucketCounts: { c: 1 }, ...patch });
const practice = (patch: Partial<OpsPracticeSet> = {}): OpsPracticeSet => ({ id: "p", subjectId: "s", title: "Practice", published: true, difficulty: "Mixed", bloomMix: [], questionCount: 1, totalQuestions: 1, mode: "manual", questionIds: ["p1"], ...patch });
const data = (patch: Partial<EditLockData> = {}): EditLockData => freezePublishedAssessments({ questions: [q("q1"), q("q2")], opsAssessments: [assessment()], opsPracticeSets: [], questionBuckets: [{ id: "A", subjectId: "s", bank: "assessment", name: "Alpha", questionIds: ["q1"], active: true }], topics: [], chapters: [], ...patch });
const changeSet = (d: EditLockData, patch: Partial<OpsAssessment>): EditLockData => ({ ...d, opsAssessments: d.opsAssessments.map((a) => ({ ...a, ...patch })) });

const fields: [string, Partial<OpsAssessment>][] = [
  ["buckets", { setBuckets: [{ bucketId: "A", gives: 1 }] }], ["pins", { questionPins: [{ bucketId: "A", questionId: "q1", position: 1 }] }],
  ["marking", { multiMarking: "partial" }], ["avoid repeats", { avoidRepeat: true }], ["chapter filters", { filterChapterIds: ["different"] }],
  ["topic filters", { filterTopicIds: ["different"] }], ["difficulty filters", { filterDifficulty: "hard" }], ["BTL filters", { filterBtl: ["create"] }],
  ["total", { totalQuestions: 2 }], ["selection mode", { mode: "manual" }], ["shuffle mode", { shuffleMode: "all" }], ["difficulty counts", { difficultyMode: "counts", difficultyCounts: { easy: 1, medium: 0, hard: 0 } }],
];
for (const [name, patch] of fields) test(`published assessment locks ${name}`, () => {
  const before = data();
  assert.ok(editTransitionErrors(before, changeSet(before, patch)).includes("Unpublish to change — Exam X"));
});
test("unpublished assessment allows paper edits; published title/instructions remain editable", () => {
  const d = data();
  assert.deepEqual(editTransitionErrors(d, changeSet(d, { title: "Renamed exam", instructions: "New instructions" })), []);
  const draft = changeSet(d, { published: false });
  assert.deepEqual(editTransitionErrors(draft, changeSet(draft, { totalQuestions: 5, multiMarking: "partial" })), []);
});
test("bucket gives, order and rules are locked", () => {
  const d = data({ opsAssessments: [assessment({ mode: "buckets", setBuckets: [{ bucketId: "A", gives: 1 }] })] });
  for (const rows of [[{ bucketId: "A", gives: 2 }], [{ bucketId: "B", gives: 1 }, { bucketId: "A", gives: 1 }], [{ bucketId: "A", gives: 1, rule: { chapterId: "c" } }]]) {
    assert.ok(editTransitionErrors(d, changeSet(d, { setBuckets: rows })).some((r) => r.includes("Unpublish to change")));
  }
});
test("library bucket membership cannot add/remove questions (also covers Excel's proposed mutation)", () => {
  const d = data({ opsAssessments: [assessment({ mode: "buckets", setBuckets: [{ bucketId: "A", gives: 1 }] })] });
  for (const ids of [[], ["q1", "q2"]]) {
    const after = { ...d, questionBuckets: d.questionBuckets.map((b) => ({ ...b, questionIds: ids })) };
    assert.ok(editTransitionErrors(d, after).includes("Used by published assessment Exam X"));
  }
});
const questionPatches: [string, Partial<QuestionItem>][] = [["delete", { active: false }], ["unpublish", { published: false }], ["type", { type: "multi" }], ["question text", { stem: "New question" }], ["read-aloud text", { ttsText: "New spoken text" }]];
for (const [name, patch] of questionPatches) test(`published pool question cannot ${name}`, () => {
  const d = data();
  const after = { ...d, questions: d.questions.map((q) => q.id === "q1" ? { ...q, ...patch } : q) };
  assert.ok(editTransitionErrors(d, after).includes("Used by published assessment Exam X"));
});
test("bulk refusal is atomic even when only one of the changed questions is protected", () => {
  const d = data({ questions: [q("q1"), q("outside", { chapterId: "other" })] });
  const after = { ...d, questions: d.questions.map((q) => ({ ...q, published: false })) };
  assert.ok(editTransitionErrors(d, after).includes("Used by published assessment Exam X"));
  assert.equal(d.questions.every((q) => q.published), true);
});
test("auto membership stays frozen when new questions arrive; republish admits them", () => {
  const d = data();
  const a = d.opsAssessments[0];
  assert.ok(a);
  const after = { ...d, questions: [...d.questions, q("new")] };
  assert.deepEqual(editTransitionErrors(d, after), []);
  assert.deepEqual(frozenQuestions(a, after.questions)?.map((q) => q.id), ["q1", "q2"]);
  const unpublished = preparePublicationTransition(d, changeSet(d, { published: false }));
  const republished = preparePublicationTransition(unpublished, { ...after, opsAssessments: unpublished.opsAssessments.map((x) => ({ ...x, published: true })) });
  assert.deepEqual(republished.opsAssessments[0]?.publicationPool?.questionIds, ["q1", "q2", "new"]);
});
test("rule pool membership is frozen for preview and attempt draws, not just the panel", () => {
  const d = data({ opsAssessments: [assessment({ mode: "buckets", setBuckets: [{ bucketId: "A", gives: 1, rule: { difficulty: "easy" } }] })] });
  const a = d.opsAssessments[0];
  assert.ok(a);
  const eligible = [...d.questions, q("new")];
  assert.deepEqual(ctxFor(a, d.questionBuckets, eligible).pools['A']?.map((q) => q.id), ["q1", "q2"]);
  for (let i = 0; i < 20; i++) {
    const paper = generatePaper(a, null, { bank: "assessment", eligible, library: d.questionBuckets });
    assert.ok(paper);
    assert.equal(paper.some((p) => p.question.id === "new"), false);
  }
});
test("unpublish and deactivate are blocked while any attempt for this assessment is in progress", () => {
  const d = data();
  for (const patch of [{ published: false }, { active: false }]) {
    assert.deepEqual(editTransitionErrors(d, changeSet(d, patch), new Set(["a"])), ["Cannot unpublish Exam X: an attempt is in progress."]);
  }
  assert.deepEqual(editTransitionErrors(d, { ...d, opsAssessments: [] }, new Set(["a"])), ["Cannot unpublish Exam X: an attempt is in progress."]);
  assert.deepEqual(editTransitionErrors(d, changeSet(d, { published: false }), new Set(["another"])), []);
});
test("practice stays editable when valid, but removing a published set's required question is refused", () => {
  const d = data({ opsAssessments: [], questions: [q("p1", { bank: "practice" })], opsPracticeSets: [practice()] });
  assert.deepEqual(editTransitionErrors(d, { ...d, opsPracticeSets: [practice({ title: "Renamed practice" })] }), []);
  const after = { ...d, questions: d.questions.map((q) => ({ ...q, active: false })) };
  assert.ok(editTransitionErrors(d, after).some((r) => r.startsWith("Cannot change published practice set Practice:")));
});
test("published practice edits recheck total, pools and audio against the proposed values", () => {
  const d = data({ opsAssessments: [], questions: [q("p1", { bank: "practice" })], opsPracticeSets: [practice({ audioRequired: true })] });
  assert.ok(editTransitionErrors(d, { ...d, opsPracticeSets: [practice({ audioRequired: true, totalQuestions: 2 })] }).some((r) => r.includes("Cannot change published practice set Practice")));
  assert.ok(editTransitionErrors(d, { ...d, questions: d.questions.map((q) => ({ ...q, ttsUrl: "", ttsStatus: "not_generated" as const })) }).some((r) => r.includes("Audio is required")));
});

test("inline custom assessment pool questions receive the same text locks", () => {
  const own = q("own");
  const d = data({ opsAssessments: [assessment({ mode: "custom", customQuestions: [own] })] });
  const after = changeSet(d, { customQuestions: [{ ...own, stem: "New inline text" }] });
  assert.ok(editTransitionErrors(d, after).includes("Used by published assessment Exam X"));
});
test("other question details can change without changing the published pool membership", () => {
  const d = data();
  const after = { ...d, questions: d.questions.map((q) => ({ ...q, explanation: "Updated explanation", subtopic: "Details" })) };
  assert.deepEqual(editTransitionErrors(d, after), []);
  assert.deepEqual(after.opsAssessments[0]?.publicationPool, d.opsAssessments[0]?.publicationPool);
});
