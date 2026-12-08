import type { AdaptiveConfig } from "./adaptive-engine";

export type PracticeMedia = {
  kind: "image" | "video" | "youtube" | "audio";
  url: string;
  caption?: string;
};

export type PracticeOption = {
  /** Stable id of the option in the bank question; unchanged by option shuffling. */
  id?: string;
  text: string;
  media?: string | null;
};

export type PracticeQuestion = {
  id: string;
  stem: string;
  media?: PracticeMedia;
  options: PracticeOption[];
  correctIndexes: number[];
  /** Correct answers by option id, as stored with the paper. */
  correctOptionIds?: string[];
  /** Paper slot (1-based), whether the question is pinned there, and the bucket it came from. */
  position?: number;
  isPinned?: boolean;
  bucketId?: string | null;
  multi: boolean;
  explanation: string;
  bloomLevel: string;
  difficulty: "easy" | "medium" | "hard";
  topicName: string;
  /**
   * Topic id this question is tagged to. Carried through from the Ops question
   * bank so the results page can resolve learning material / lessons by id
   * instead of fragile name matching. Demo questions derive it from their
   * practice card. Optional so attempts persisted before this field existed
   * still load.
   */
  topicId?: string;
  chapterId?: string;
  chapterName?: string;
  marks: number;
  /** MCQ (multiple): how a partly correct answer is marked (absent = full). */
  marking?: "full" | "partial";
};

/** Correct option indexes of a paper question, read from the stored option ids when present. */
export const correctIndexesOf = (q: Pick<PracticeQuestion, "options" | "correctIndexes" | "correctOptionIds">): number[] =>
  q.correctOptionIds?.length && q.options.every((o) => o.id)
    ? q.options.flatMap((o, i) => (q.correctOptionIds!.includes(o.id!) ? [i] : []))
    : q.correctIndexes;

export type PracticeSession = {
  practiceId: string;
  /** The Ops practice set behind this attempt (absent on demo sets). */
  setId?: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  title: string;
  chapterName: string;
  topicName: string;
  difficulty: string;
  questionCount: number;
  timeLimitMinutes: number;
  retakes: number;
  reveal: "immediate" | "end";
  /** Where the questions came from — a configured Ops set, or demo content. */
  source: "configured" | "demo";
  sourceLabel: string;
  questions: PracticeQuestion[];
  /**
   * Present when the Ops practice set is configured as a computer-adaptive
   * test: questions are drawn live from `pool` based on how the learner does.
   */
  adaptive?: AdaptiveConfig & { pool: PracticeQuestion[] };
};
