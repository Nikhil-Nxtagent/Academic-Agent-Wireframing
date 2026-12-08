import type { QuestionBloomLevel, QuestionItem, QuestionType } from "@/data/mockStore";
import { DIFFICULTIES, QUESTION_BLOOM_KEYS } from "@/components/ops/subject/question-io";

export type QuestionDraft = Omit<QuestionItem, "id"> & { id?: string };

/** Question types answered in the candidate's own words instead of options. */
export const WRITTEN_TYPES: QuestionType[] = ["short", "video", "essay", "code", "voice"];
export const OPTION_TYPES: QuestionType[] = ["mcq", "multi", "truefalse"];
export const isOptionType = (t: QuestionType) => OPTION_TYPES.includes(t);
/** Text / Video answers: model answer + tips, no options. */
export const isModelAnswerType = (t: QuestionType) => t === "short" || t === "video";

export const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "MCQ (single)",
  multi: "MCQ (multiple)",
  truefalse: "True / False",
  short: "Text answer",
  video: "Video answer",
  essay: "Essay (400–500 words)",
  code: "Code answer",
  voice: "Voice / verbal answer",
};
export const QUESTION_TYPES = Object.keys(TYPE_LABEL) as QuestionType[];

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
export const MAX_TIPS = 20;

/** Only published, active questions are used or counted anywhere. */
export const isUsable = (q: Pick<QuestionItem, "published" | "active">) => q.published && q.active !== false;

/** Every BTL level a question sits at (older questions carry a single level). */
export const levelsOf = (q: Pick<QuestionItem, "bloomLevel" | "bloomLevels">): QuestionBloomLevel[] =>
  q.bloomLevels?.length ? q.bloomLevels : q.bloomLevel ? [q.bloomLevel] : [];

/** Does the draft hold answers that only make sense for its current type? */
export function hasTypeData(d: QuestionDraft): boolean {
  if (isOptionType(d.type)) {
    if (d.type === "truefalse") return false;
    return d.options.some((o) => o.trim()) || !!d.optionMedia?.some(Boolean);
  }
  return !!(
    d.answerText?.trim() || d.tips?.some((t) => t.trim()) || d.rubricPoints?.some((r) => r.trim()) || d.starterCode?.trim()
  );
}

/** Switches type and drops every field that belonged to the old type. */
export function withType(d: QuestionDraft, type: QuestionType): QuestionDraft {
  const sameFamily = (d.type === "mcq" && type === "multi") || (d.type === "multi" && type === "mcq");
  if (sameFamily) {
    return { ...d, type, correctIndexes: type === "mcq" ? d.correctIndexes.slice(0, 1) : d.correctIndexes, marking: undefined };
  }
  const cleared: QuestionDraft = {
    ...d,
    type,
    options: [],
    optionMedia: undefined,
    correctIndexes: [0],
    marking: undefined,
    answerText: undefined,
    tips: undefined,
    rubricPoints: undefined,
    wordMin: undefined,
    wordMax: undefined,
    language: undefined,
    starterCode: undefined,
    maxRecordSeconds: undefined,
  };
  if (type === "truefalse") return { ...cleared, options: ["True", "False"] };
  if (type === "mcq") return { ...cleared, options: ["", "", "", ""] };
  if (type === "multi") return { ...cleared, options: ["", "", "", ""], correctIndexes: [] };
  return cleared;
}

export interface ValidateOptions {
  /** Question bank rules: practice needs a topic, assessment needs a chapter. */
  bankRules?: boolean;
  /** Essay / code / voice answers need a rubric (Excel has no rubric column). */
  requireRubric?: boolean;
}

const letter = (i: number) => String.fromCharCode(65 + i);

/** Checks a draft against every question rule; `clean` is set only when there are no errors. */
export function validateQuestion(
  draft: QuestionDraft,
  { bankRules = false, requireRubric = true }: ValidateOptions = {},
): { clean?: QuestionDraft; errors: string[] } {
  const errors: string[] = [];
  const stem = draft.stem.trim();
  if (!stem) errors.push("Question text is required");
  if (!DIFFICULTIES.includes(draft.difficulty)) errors.push("Pick a difficulty");

  const rawLevels = levelsOf(draft);
  const levels = QUESTION_BLOOM_KEYS.filter((b) => rawLevels.includes(b));
  if (rawLevels.length === 0) errors.push("Pick at least one BTL level");
  else if (rawLevels.some((b) => !QUESTION_BLOOM_KEYS.includes(b))) errors.push("BTL levels must be between 1 and 6");
  else if (new Set(rawLevels).size !== rawLevels.length) errors.push("BTL levels can't repeat");

  if (!(Number(draft.marks) > 0)) errors.push("Marks must be more than 0");

  if (bankRules) {
    if ((draft.bank ?? "practice") === "practice" && !draft.topicId) errors.push("Practice-bank questions need a topic");
    if (draft.bank === "assessment" && !draft.chapterId) errors.push("Assessment-bank questions need a chapter");
  }

  // Viva questions are always spoken voice answers, regardless of authored type.
  const isViva = !!draft.viva;
  const type: QuestionType = isViva ? "voice" : draft.type;
  if (!QUESTION_TYPES.includes(type)) errors.push("Pick a question type");
  const written = !isOptionType(type);

  // An option is text, a picture, or both.
  const kept = written
    ? []
    : draft.options
        .map((o, i) => ({ text: o.trim(), pic: draft.optionMedia?.[i]?.trim() || null, i }))
        .filter((x) => x.text || x.pic);
  const correct = kept.map((x, pos) => (draft.correctIndexes.includes(x.i) ? pos : -1)).filter((p) => p >= 0);

  if (!written) {
    if (kept.length < MIN_OPTIONS) errors.push(`Add at least ${MIN_OPTIONS} options`);
    if (kept.length > MAX_OPTIONS) errors.push(`No more than ${MAX_OPTIONS} options`);
    const seen = new Map<string, number>();
    kept.forEach((x, pos) => {
      const key = `${x.text}\u0000${x.pic ?? ""}`;
      const first = seen.get(key);
      if (first === undefined) seen.set(key, pos);
      else errors.push(`Options ${letter(first)} and ${letter(pos)} are the same`);
    });
    if (type === "multi") {
      if (correct.length === 0) errors.push("Pick at least 1 correct option");
      else if (kept.length > 0 && correct.length === kept.length) errors.push("Not every option can be correct");
    } else if (correct.length !== 1) {
      errors.push("Pick exactly 1 correct option");
    }
  }

  const rubricPoints = (draft.rubricPoints ?? []).map((r) => r.trim()).filter(Boolean);
  const tips = (draft.tips ?? []).map((t) => t.trim()).filter(Boolean);
  if (isViva) {
    if (rubricPoints.length === 0) errors.push("Add at least one rubric point so the spoken answer can be graded");
    if (!draft.answerText?.trim()) errors.push("Add a model answer the examiner compares against");
  } else if (isModelAnswerType(type)) {
    if (!draft.answerText?.trim()) errors.push("Model answer is required");
    if (tips.length > MAX_TIPS) errors.push(`No more than ${MAX_TIPS} tips`);
  } else if (written && requireRubric && rubricPoints.length === 0) {
    errors.push("Add at least one rubric point so the answer can be graded");
  }

  if (draft.media && !draft.media.url?.trim()) errors.push("Media file is missing — upload a file or remove the media");

  if (errors.length) return { errors };

  const spoken = isViva || type === "voice";
  const ttsText = draft.ttsText?.trim() || (spoken ? stem : undefined);
  const optionMedia = kept.map((x) => x.pic);
  const clean: QuestionDraft = {
    ...draft,
    type,
    stem,
    bloomLevels: levels,
    bloomLevel: levels[0]!,
    options: kept.map((x) => x.text),
    optionMedia: optionMedia.some(Boolean) ? optionMedia : undefined,
    correctIndexes: written ? [0] : correct,
    marking: type === "multi" && (draft.bank ?? "practice") === "practice" ? (draft.marking ?? "set") : undefined,
    answerText: written ? draft.answerText?.trim() || undefined : undefined,
    tips: isModelAnswerType(type) && tips.length ? tips : undefined,
    rubricPoints: rubricPoints.length ? rubricPoints : undefined,
    media: draft.media?.url?.trim() ? draft.media : undefined,
    ttsText,
    ...(spoken
      ? {
          ttsUrl: draft.ttsUrl ?? "",
          ttsStatus: draft.ttsStatus ?? (draft.ttsUrl ? "ready" : "not_generated"),
          answer: draft.answer?.trim() || undefined,
        }
      : {}),
    subtopic: draft.subtopic?.trim() || undefined,
    technicalTerms: draft.technicalTerms?.length ? draft.technicalTerms : undefined,
    prerequisites: draft.prerequisites?.length ? draft.prerequisites : undefined,
  };
  return { clean, errors };
}

/** Questions that carry read-aloud audio: viva questions and any question with read-aloud text. */
export const hasReadAloud = (q: Pick<QuestionItem, "viva" | "ttsText">) => !!q.viva || !!q.ttsText?.trim();
