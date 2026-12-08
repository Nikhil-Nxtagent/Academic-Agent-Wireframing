/**
 * Can this practice set / assessment be published? One function answers it for the eligibility
 * panel (dialogs and cards), the Save button and the "Visible to students" switch. Pure.
 */
import { frozenQuestions, type PublishedPoolSet } from "./published-pool";
import type { QuestionItem } from "@/data/mockStore";
import { checkPaper, type PaperFields } from "@/components/ops/subject/paper-check";
import { isUsable } from "./question-rules";
import { checkSetBuckets, ctxFor, fillable, ONE_BUCKET_RULE, type QuestionPin, type SetBucket } from "./set-buckets";
import { equalMarks, filterPool, pickErrors, unequalMarksMessage, type SetFilters } from "./set-rules";
import { audioLight, audioRequiredFor, type AudioLight, type TtsBank } from "./tts";

export interface EligSet extends SetFilters, PaperFields, PublishedPoolSet {
  setBuckets?: SetBucket[];
  questionPins?: QuestionPin[];
  questionIds?: string[];
  customQuestions?: QuestionItem[];
  audioRequired?: boolean;
}

export interface EligSource {
  bank: TtsBank;
  /** Active questions of this bank that the set may use (before its filters). */
  questions: QuestionItem[];
  /** The subject's bucket library for this bank. */
  library: { id: string; name: string; questionIds: string[]; active?: boolean }[];
  /** Auto mode groups by topic (practice) or chapter (assessment). */
  label: "topic" | "chapter";
  nameOf: (id: string) => string;
}

export interface BucketLine { id: string; name: string; pool: number; gives: number; short: number }

export interface Eligibility {
  /** Questions the paper needs. */
  total: number;
  /** Published, active questions inside the filters. */
  matching: number;
  /** Every question a paper of this set could show. */
  pool: QuestionItem[];
  enough: boolean;
  buckets: BucketLine[];
  overlaps: string[];
  mixedMarks: string[];
  audio: AudioLight;
  /** Problems with the counts, picks, buckets and pins (these also block saving a draft). */
  structural: string[];
  /** Every reason the set can't be published; empty = publishable. */
  reasons: string[];
}

export function checkEligibility(set: EligSet, src: EligSource): Eligibility {
  const required = audioRequiredFor(set, src.bank);
  const custom = set.mode === "custom";
  const frozen = frozenQuestions(set, src.questions);
  const filtered = frozen ?? filterPool(set, custom ? (set.customQuestions ?? []) : src.questions);
  const usable = filtered.filter(isUsable);
  const total = custom ? (set.customQuestions ?? []).length : (set.totalQuestions ?? (set.mode === "manual" ? set.questionIds?.length : set.questionCount) ?? 0);
  const bucketOf = (q: QuestionItem) => set.published && set.publicationPool
    ? Object.entries(set.publicationPool.bucketQuestionIds).find(([, ids]) => ids.includes(q.id))?.[0]
    : (src.bank === "practice" ? q.topicId : q.chapterId);

  const structural: string[] = [];
  const extra: string[] = [];
  const buckets: BucketLine[] = [];
  const overlaps: string[] = [];
  const mixedMarks: string[] = [];
  let pool = usable;
  const marks = (where: string, qs: QuestionItem[]) => {
    const m = equalMarks(qs);
    if (m && !m.ok) mixedMarks.push(unequalMarksMessage(where, m.values));
  };

  if (set.mode === "buckets") {
    const ctx = ctxFor(set, src.library, usable);
    const res = checkSetBuckets(ctx);
    structural.push(...res.errors);
    overlaps.push(...res.errors.filter((e) => e.includes(ONE_BUCKET_RULE)), ...res.warnings);
    const ids = new Set<string>();
    for (const r of ctx.rows) {
      const p = ctx.pools[r.bucketId] ?? [];
      p.forEach((q) => ids.add(q.id));
      buckets.push({ id: r.bucketId, name: ctx.nameOf(r.bucketId), pool: p.length, gives: r.gives, short: Math.max(r.gives - p.length, 0) });
      marks(ctx.nameOf(r.bucketId), p);
    }
    pool = usable.filter((q) => ids.has(q.id));
    // Reserve pins before checking distinct-question feasibility: those questions cannot fill another bucket.
    const pinned = new Set(ctx.pins.map((p) => p.questionId));
    const remaining = ctx.rows.map((r) => ({ ...r, gives: Math.max(r.gives - ctx.pins.filter((p) => p.bucketId === r.bucketId).length, 0) }));
    const freePools = Object.fromEntries(ctx.rows.map((r) => [r.bucketId, (ctx.pools[r.bucketId] ?? []).filter((q) => !pinned.has(q.id))]));
    const can = pinned.size + fillable(remaining, freePools);
    if (can < total) structural.push(`Only ${can} different questions can be drawn across the buckets; ${total} needed.`);
    for (const r of ctx.rows) {
      if (!src.library.some((b) => b.id === r.bucketId && b.active !== false)) structural.push(`${ctx.nameOf(r.bucketId)} is no longer active. Remove it or choose another bucket.`);
    }
  } else if (set.mode === "manual") {
    const ids = new Set(set.questionIds ?? []);
    pool = usable.filter((q) => ids.has(q.id));
    // Sets picked before totals existed use every pick.
    structural.push(...pickErrors(set.questionIds ?? [], total, frozen ?? src.questions, frozen ? {} : set));
    if (new Set(set.questionIds ?? []).size !== (set.questionIds ?? []).length) structural.push("A picked question is listed more than once.");
    marks("the picked questions", pool);
  } else if (custom) {
    marks("the custom questions", pool);
  } else {
    const keys = Object.keys(set.bucketCounts ?? {});
    if (keys.length && !set.adaptive && !frozen) pool = usable.filter((q) => keys.includes(bucketOf(q) ?? ""));
    structural.push(...checkPaper(set, filtered, bucketOf, src.label, src.nameOf));
    marks(keys.length && !set.adaptive ? `the selected ${src.label}s` : "the question pool", pool);
  }

  const enough = pool.length >= total && total > 0 && !structural.length && !extra.length;
  const audio = audioLight(pool, required);
  const reasons: string[] = [];
  if (total < 1) reasons.push("Choose at least one question for the paper.");
  if (pool.length < total && usable.length >= total) reasons.push(`Only ${pool.length} published questions in this paper's pool; ${total} needed.`);
  if (usable.length < total) reasons.push(`Only ${usable.length} published question${usable.length === 1 ? "" : "s"} match the filters; ${total} needed.`);
  reasons.push(...structural, ...extra);
  if (required && audio.ready < audio.total) {
    reasons.push(`Audio is required: ${audio.ready} of ${audio.total} questions have audio. Use "Make missing audio".`);
  }
  reasons.push(...mixedMarks);
  return { total, matching: usable.length, pool, enough, buckets, overlaps, mixedMarks, audio, structural, reasons: [...new Set(reasons)] };
}
