import { frozenQuestions, type PublishedPoolSet } from "./published-pool";
import type { QuestionItem, TtsStatus } from "@/data/mockStore";
import { filterPool, type SetFilters } from "./set-rules";
import { ctxFor, type QuestionPin, type SetBucket } from "./set-buckets";

/** Fields of a practice set / assessment that decide which spoken questions need audio. */
export interface TtsSetFields extends SetFilters, PublishedPoolSet {
  subjectId: string;
  ttsEnabled?: boolean;
  viva?: boolean;
  /** Practice sets: "Audio required". */
  audioRequired?: boolean;
  mode?: "manual" | "auto" | "custom" | "buckets";
  bucketCounts?: Record<string, number>;
  questionIds?: string[];
  customQuestions?: QuestionItem[];
  setBuckets?: SetBucket[];
  questionPins?: QuestionPin[];
  totalQuestions?: number;
  adaptive?: boolean;
  active?: boolean;
}

export type TtsBank = "practice" | "assessment";

/** Audio applies only to viva-flagged questions. */
export const isSpokenQ = (q: QuestionItem) => !!q.viva;
export const ttsStatusOf = (q: QuestionItem): TtsStatus => q.ttsStatus ?? (q.ttsUrl ? "ready" : "not_generated");
export const bucketKeyOf = (bank: TtsBank) => (q: QuestionItem) => (bank === "practice" ? q.topicId : q.chapterId);

/** Is TTS on for this set? (The form defaults it on for viva papers.) */
/** Audio is required whenever Viva voce is on (assessments) or "Audio required" is on (practice sets). */
export const ttsOn = (s: TtsSetFields, bank?: TtsBank) => bank === "assessment" || !!s.audioRequired;

/** Every published active question in the effective set pool, in every selection mode. */
export function ttsTargets(s: TtsSetFields, questions: QuestionItem[], bank: TtsBank, library: { id: string; name: string; questionIds: string[]; active?: boolean }[] = []): QuestionItem[] {
  if (!ttsOn(s, bank) || s.active === false) return [];
  const inBank = s.mode === "custom" ? (s.customQuestions ?? []) : questions.filter(
    (q) => q.subjectId === s.subjectId && (q.bank ?? "practice") === bank &&
      (bank === "practice" ? q.type !== "short" && q.type !== "video" : s.viva ? !!q.viva : !q.viva),
  );
  const eligible = (frozenQuestions(s, inBank) ?? filterPool(s, inBank)).filter((q) => q.published && q.active !== false);
  if (s.mode === "manual") {
    const ids = new Set(s.questionIds ?? []);
    return eligible.filter((q) => ids.has(q.id));
  }
  if (s.mode === "buckets") {
    const ctx = ctxFor(s, library, eligible);
    const ids = new Set(Object.values(ctx.pools).flat().map((q) => q.id));
    return eligible.filter((q) => ids.has(q.id));
  }
  const keys = new Set(Object.keys(s.bucketCounts ?? {}));
  const key = bucketKeyOf(bank);
  return keys.size && !s.adaptive && s.mode !== "custom" && !(s.published && s.publicationPool) ? eligible.filter((q) => keys.has(key(q) ?? "")) : eligible;
}

export function ttsCounts(targets: QuestionItem[]) {
  let ready = 0, generating = 0, failed = 0, pending = 0;
  for (const q of targets) {
    const st = ttsStatusOf(q);
    if (st === "ready" && q.ttsUrl) ready++;
    else if (st === "generating" || st === "queued") generating++;
    else if (st === "failed") failed++;
    else pending++;
  }
  return { total: targets.length, ready, generating, failed, pending, needed: targets.length - ready };
}

/** True when TTS is on and some target question has no ready audio. */
export const ttsBlocked = (s: TtsSetFields, questions: QuestionItem[], bank: TtsBank) =>
  ttsOn(s, bank) && ttsCounts(ttsTargets(s, questions, bank)).needed > 0;

/** Publish-block message, e.g. "Audio not ready: 2 generating, 1 failed." */
export function ttsBlockMessage(targets: QuestionItem[]) {
  const c = ttsCounts(targets);
  return `Audio not ready: ${c.generating + c.pending} generating, ${c.failed} failed.`;
}

/** Why this text can't be spoken (null = fine). */
export function ttsTextProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Spoken text is empty; write spoken text";
  if (/```|<pre\b|<code\b|^( {4}|\t)\S/m.test(t)) return "Contains a code block; write spoken text";
  if (/<table\b|^\s*\|.*\|\s*$/m.test(t)) return "Contains a table; write spoken text";
  if (/!\[[^\]]*\]\(|<img\b/i.test(t)) return "Contains an image; write spoken text";
  if (/https?:\/\/|www\.|\[[^\]]+\]\([^)]+\)/i.test(t)) return "Contains a link; write spoken text";
  if (/\$[^$\n]+\$|\\\(|\\\[|\\(frac|sum|int|sqrt)\b|\^\{|_\{/.test(t)) return "Contains a formula; write spoken text";
  return null;
}

export const spokenTextOf = (q: Pick<QuestionItem, "ttsText" | "stem">) => (q.ttsText?.trim() ? q.ttsText : q.stem) ?? "";

// ---------------------------------------------------------------- audio light

/** A question "has audio" only when its latest job completed and left a link. */
export const hasAudio = (q: QuestionItem) => ttsStatusOf(q) === "ready" && !!q.ttsUrl;

/** Assessments always need audio (viva included); practice sets only with "Audio required" on. */
export const audioRequiredFor = (s: { audioRequired?: boolean }, bank: TtsBank) => bank === "assessment" || !!s.audioRequired;

export interface AudioLight { state: "ready" | "not_ready" | "not_checked"; ready: number; total: number }
/** Green only when every question in a nonempty pool has audio; grey only when audio is not required. */
export function audioLight(pool: QuestionItem[], required: boolean): AudioLight {
  const ready = pool.filter(hasAudio).length;
  const state = !required ? "not_checked" : pool.length > 0 && ready === pool.length ? "ready" : "not_ready";
  return { state, ready, total: pool.length };
}
export const audioLightLabel = (l: AudioLight) =>
  l.state === "ready" ? "Audio ready" : l.state === "not_ready" ? `Not ready ${l.ready}/${l.total}` : "Not checked";

/** Preserve audio on other edits; only the effective read-aloud text invalidates it. */
export function audioAfterEdit(before: QuestionItem, after: QuestionItem): Partial<QuestionItem> {
  return spokenTextOf(before) === spokenTextOf(after)
    ? { ttsUrl: before.ttsUrl, ttsStatus: before.ttsStatus, ttsError: before.ttsError, ttsVersion: before.ttsVersion, ttsSourceText: before.ttsSourceText, ttsNeedsRegeneration: before.ttsNeedsRegeneration }
    : { ttsUrl: "", ttsStatus: "not_generated", ttsError: undefined, ttsSourceText: undefined, ttsVersion: before.ttsVersion, ttsNeedsRegeneration: true };
}
