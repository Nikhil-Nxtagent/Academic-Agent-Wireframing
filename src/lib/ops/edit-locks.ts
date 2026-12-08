/** Domain edit locks. The store enforces these for single, bulk and Excel mutations alike. Pure. */
import type { OpsAssessment, OpsPracticeSet, QuestionItem, StoreData } from "@/data/mockStore";
import { checkEligibility } from "./eligibility";
import { ctxFor } from "./set-buckets";
import { shuffleModeOf } from "./set-rules";
import type { PublicationPool } from "./published-pool";

export const UNPUBLISH_TO_CHANGE = "Unpublish to change";
export type EditLockData = Pick<StoreData, "opsAssessments" | "opsPracticeSets" | "questions" | "questionBuckets" | "topics" | "chapters">;
const live = (a: { published?: boolean; active?: boolean }) => !!a.published && a.active !== false;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function eligibilitySource(set: { subjectId: string; viva?: boolean }, data: Pick<StoreData, "questions" | "questionBuckets" | "topics" | "chapters">, bank: "assessment" | "practice") {
  return {
    bank,
    questions: data.questions.filter((q) => q.subjectId === set.subjectId && (q.bank ?? "practice") === bank &&
      (bank === "practice" ? q.type !== "short" && q.type !== "video" : set.viva ? !!q.viva || q.type === "voice" : !q.viva)),
    library: data.questionBuckets.filter((b) => b.subjectId === set.subjectId && b.bank === bank),
    label: bank === "practice" ? "topic" as const : "chapter" as const,
    nameOf: (id: string) => (bank === "practice" ? data.topics : data.chapters).find((x) => x.id === id)?.name ?? id,
  };
}

/** Capture from the live bank only on publish/republish, never on ordinary edits. */
export function capturePublication(set: OpsAssessment, data: EditLockData): PublicationPool {
  const src = eligibilitySource(set, data, "assessment");
  // Legacy Auto papers used chapter/difficulty/Bloom fields instead of the newer count/filter fields.
  if ((set.mode ?? "auto") === "auto" && !Object.keys(set.bucketCounts ?? {}).length) {
    src.questions = src.questions.filter((q) =>
      (!(set.chapterIds ?? []).length || !!q.chapterId && set.chapterIds.includes(q.chapterId)) &&
      (!set.difficulty || set.difficulty === "Mixed" || q.difficulty === set.difficulty.toLowerCase()) &&
      (!(set.bloomMix ?? []).length || set.bloomMix?.includes(q.bloomLevel as never)),
    );
  }
  const result = checkEligibility({ ...set, published: false }, src);
  const pool = result.pool;
  let bucketQuestionIds: Record<string, string[]> = {};
  if (set.mode === "buckets") {
    const ctx = ctxFor({ ...set, published: false }, src.library, pool);
    bucketQuestionIds = Object.fromEntries(ctx.rows.map((r) => [r.bucketId, (ctx.pools[r.bucketId] ?? []).map((q) => q.id)]));
  } else {
    bucketQuestionIds = Object.fromEntries(Object.keys(set.bucketCounts ?? {}).map((id) => [id, pool.filter((q) => q.chapterId === id).map((q) => q.id)]));
  }
  return { questionIds: pool.map((q) => q.id), bucketQuestionIds };
}

/** Older published assessments get their first snapshot when this demo store is restored. */
export function freezePublishedAssessments<D extends EditLockData>(data: D): D {
  return { ...data, opsAssessments: data.opsAssessments.map((a) => live(a) && !a.publicationPool ? { ...a, publicationPool: capturePublication(a, data) } : a) };
}

export function assessmentForQuestion(id: string, data: EditLockData): OpsAssessment | undefined {
  return data.opsAssessments.find((a) => live(a) && (a.publicationPool?.questionIds ?? capturePublication(a, data).questionIds).includes(id));
}
export function assessmentForBucket(id: string, data: Pick<StoreData, "opsAssessments">): OpsAssessment | undefined {
  return data.opsAssessments.find((a) => live(a) && a.mode === "buckets" && a.setBuckets?.some((r) => r.bucketId === id));
}
export const usedByMessage = (a: { title: string }) => `Used by published assessment ${a.title}`;

const lockedValues = (a: OpsAssessment) => ({
  setBuckets: a.setBuckets ?? [], questionPins: a.questionPins ?? [],
  multiMarking: a.multiMarking ?? "full", negativeMarking: a.negativeMarking ?? 0,
  avoidRepeat: !!a.avoidRepeat, filterChapterIds: a.filterChapterIds ?? [], filterTopicIds: a.filterTopicIds ?? [],
  filterDifficulty: a.filterDifficulty ?? null, filterBtl: a.filterBtl ?? [],
  total: a.totalQuestions ?? a.questionCount ?? a.questionIds?.length ?? 0,
  mode: a.mode ?? "auto", questionIds: a.questionIds ?? [], shuffleMode: shuffleModeOf(a),
  bucketCounts: a.bucketCounts ?? {}, difficultyMode: a.difficultyMode ?? "any",
  difficultyCounts: a.difficultyMode === "counts" ? a.difficultyCounts : null,
  btlMode: a.btlMode ?? "any", btlCounts: a.btlMode === "counts" ? a.btlCounts : null,
  chapterIds: a.chapterIds ?? [], difficulty: a.difficulty ?? "Mixed", bloomMix: a.bloomMix ?? [],
  viva: !!a.viva, adaptive: !!a.adaptive,
  adaptiveLength: a.adaptiveLength ?? 12, adaptiveMinQuestions: a.adaptiveMinQuestions ?? 6,
  adaptiveStart: a.adaptiveStart ?? "medium", adaptiveCoverage: a.adaptiveCoverage ?? "spread",
  adaptivePrecision: a.adaptivePrecision ?? "standard", adaptiveEarlyStop: a.adaptiveEarlyStop !== false,
});
export const assessmentFieldsChanged = (before: OpsAssessment, after: OpsAssessment) => !same(lockedValues(before), lockedValues(after));
export function questionFieldsChanged(before: QuestionItem, after?: QuestionItem): boolean {
  return !after || after.active === false || !after.published || before.type !== after.type || !!before.viva !== !!after.viva || before.stem !== after.stem || (before.ttsText ?? "") !== (after.ttsText ?? "");
}

/** Any failure refuses the whole proposed mutation, including bulk imports and edits. */
export function editTransitionErrors(before: EditLockData, after: EditLockData, inProgress: ReadonlySet<string> = new Set()): string[] {
  const reasons: string[] = [];
  for (const a of before.opsAssessments.filter(live)) {
    const next = after.opsAssessments.find((x) => x.id === a.id);
    if (!next || !live(next)) {
      if (inProgress.has(a.id)) reasons.push(`Cannot unpublish ${a.title}: an attempt is in progress.`);
      // Unpublish is a separate action. It does not also change the paper's locked fields.
      if (next && assessmentFieldsChanged(a, next)) reasons.push(`${UNPUBLISH_TO_CHANGE} — ${a.title}`);
    } else if (assessmentFieldsChanged(a, next) || !same(a.publicationPool, next.publicationPool)) {
      reasons.push(`${UNPUBLISH_TO_CHANGE} — ${a.title}`);
    }
    const snapshot = a.publicationPool ?? capturePublication(a, before);
    for (const id of snapshot.questionIds) {
      const q = before.questions.find((q) => q.id === id) ?? a.customQuestions?.find((q) => q.id === id);
      const changed = after.questions.find((q) => q.id === id) ?? next?.customQuestions?.find((q) => q.id === id);
      if (q && questionFieldsChanged(q, changed)) reasons.push(usedByMessage(a));
    }
    for (const r of a.setBuckets ?? []) {
      const b = before.questionBuckets.find((b) => b.id === r.bucketId);
      const n = after.questionBuckets.find((b) => b.id === r.bucketId);
      if (b && (!n || n.active === false || !same(b.questionIds, n.questionIds))) reasons.push(usedByMessage(a));
    }
  }

  for (const p of after.opsPracticeSets.filter(live)) {
    const old = before.opsPracticeSets.find((x) => x.id === p.id);
    const src = eligibilitySource(p, after, "practice");
    const nextCheck = checkEligibility(p, src);
    // Only an edit affecting this published practice set triggers its checks.
    const oldCheck = old ? checkEligibility(old, eligibilitySource(old, before, "practice")) : null;
    const oldPool = oldCheck?.pool ?? [];
    const changed = !old || !same(old, p) || !same(oldPool, nextCheck.pool) ||
      (p.mode === "buckets" && !same(
        eligibilitySource(p, before, "practice").library.filter((b) => p.setBuckets?.some((r) => r.bucketId === b.id)),
        src.library.filter((b) => p.setBuckets?.some((r) => r.bucketId === b.id)),
      ));
    if (changed && nextCheck.reasons.length) reasons.push(`Cannot change published practice set ${p.title}: ${nextCheck.reasons.join(" ")}`);
  }
  return [...new Set(reasons)];
}

/** Apply the transition only after all locks passed; snapshots refresh on republish only. */
export function preparePublicationTransition<D extends EditLockData>(before: D, after: D): D {
  return { ...after, opsAssessments: after.opsAssessments.map((a) => {
    const old = before.opsAssessments.find((x) => x.id === a.id);
    if (!live(a)) return { ...a, publicationPool: undefined };
    return !old || !live(old) ? { ...a, publicationPool: capturePublication(a, after) } : a;
  }) };
}
