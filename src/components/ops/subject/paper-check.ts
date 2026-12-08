import type { BloomAxisKey, QuestionItem } from "@/data/mockStore";
import { ZERO_BTL, validBtl, type BtlCounts, LEVELS, paperErrors, type DifficultyCounts, type PaperSpec } from "@/lib/ops/buckets";

/** Fields shared by practice sets and assessments that drive the bucket × difficulty draw. */
export interface PaperFields {
  mode?: "manual" | "auto" | "custom" | "buckets";
  adaptive?: boolean;
  bloomMix?: BloomAxisKey[];
  totalQuestions?: number;
  questionCount?: number;
  bucketCounts?: Record<string, number>;
  difficultyMode?: "any" | "counts";
  difficultyCounts?: DifficultyCounts;
  btlMode?: "any" | "counts";
  btlCounts?: BtlCounts;
}

export const ZERO_LEVELS: DifficultyCounts = { easy: 0, medium: 0, hard: 0 };
export const isBucketed = (p: PaperFields) =>
  (p.mode ?? "auto") === "auto" && !p.adaptive && Object.keys(p.bucketCounts ?? {}).length > 0;

export const specOf = (p: PaperFields): PaperSpec => ({
  bucketCounts: p.bucketCounts ?? {},
  difficultyCounts: p.difficultyMode === "counts" ? (p.difficultyCounts ?? ZERO_LEVELS) : null,
  btlCounts: p.btlMode === "counts" ? (p.btlCounts ?? ZERO_BTL) : null,
  total: p.totalQuestions ?? p.questionCount ?? 0,
});

/** Published questions matching the Bloom filter (empty filter = every level). */
export const bloomPool = (pool: QuestionItem[], bloomMix: BloomAxisKey[] | undefined) =>
  pool.filter((q) => q.published !== false && ((bloomMix ?? []).length === 0 || (bloomMix ?? []).some((b) => b === q.bloomLevel)));

export const levelAvailability = (pool: QuestionItem[], ids: string[], bucketOf: (q: QuestionItem) => string | undefined) => {
  const out = { ...ZERO_LEVELS };
  for (const q of pool) {
    const b = bucketOf(q);
    if (!b || !ids.includes(b)) continue;
    const l = LEVELS.includes(q.difficulty as never) ? (q.difficulty as keyof DifficultyCounts) : "medium";
    out[l]++;
  }
  return out;
};

export const checkPaper = (
  p: PaperFields,
  pool: QuestionItem[],
  bucketOf: (q: QuestionItem) => string | undefined,
  label: "chapter" | "topic",
  nameOf: (id: string) => string,
) => (isBucketed(p) ? paperErrors(pool.filter((q) => q.published !== false), bucketOf, specOf(p), label, nameOf) : []);

export const btlAvailability = (pool: QuestionItem[], ids: string[], bucketOf: (q: QuestionItem) => string | undefined): BtlCounts => {
  const out = { ...ZERO_BTL };
  for (const q of pool) {
    if (q.published !== false && ids.includes(bucketOf(q) ?? "") && validBtl(q.bloomLevel)) out[q.bloomLevel]++;
  }
  return out;
};
