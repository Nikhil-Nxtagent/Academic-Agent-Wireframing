/**
 * The one paper generator: student attempts and the admin preview both call generatePaper.
 * Also owns the seen_questions history that "Avoid repeat questions" reads.
 */
import { frozenQuestions, type PublishedPoolSet } from "./published-pool";
import { drawPaper, type BucketCounts } from "./buckets";
import { ctxFor, drawSetPaper, layoutSlots, type QuestionPin, type SetBucket } from "./set-buckets";
import { shuffleModeOf, shuffleSlots, type ShuffleMode } from "./set-rules";

type DrawPool = Parameters<typeof drawPaper>[0][number];
type SetPool = Parameters<typeof ctxFor>[2][number];
export type PaperQ = DrawPool & SetPool & { id: string; chapterId?: string; topicId?: string };

export interface PaperSet extends PublishedPoolSet {
  id?: string;
  mode?: string;
  adaptive?: boolean;
  totalQuestions?: number;
  questionCount?: number;
  /** Buckets mode. */
  setBuckets?: SetBucket[];
  questionPins?: QuestionPin[];
  /** Auto mode: questions per topic (practice) or chapter (assessment). */
  bucketCounts?: BucketCounts;
  difficultyMode?: string;
  difficultyCounts?: { easy: number; medium: number; hard: number } | null;
  btlMode?: string;
  btlCounts?: Parameters<typeof drawPaper>[2]["btlCounts"];
  /** Pick from bank. */
  questionIds?: string[];
  shuffleMode?: ShuffleMode;
  shuffleQuestions?: boolean;
  avoidRepeat?: boolean;
}

export interface PaperSource<Q extends PaperQ> {
  bank: "practice" | "assessment";
  /** Bank questions that are published, active and inside the set's filters. */
  eligible: Q[];
  /** The subject's bucket library for this bank. */
  library: { id: string; name: string; questionIds: string[]; active?: boolean }[];
  /** Overrides the stored history (tests). */
  seen?: SeenMap;
  rand?: () => number;
}

/** One question of a generated paper, as stored with the attempt. */
export interface PaperItem<Q> {
  question: Q;
  /** 1-based position in the paper. */
  position: number;
  /** Fixed at this position in every paper. */
  isPinned: boolean;
  /** Named bucket (Buckets mode) or topic / chapter (Auto); null for Pick from bank. */
  bucketId: string | null;
}

/** Sets whose paper comes from generatePaper; custom tests, adaptive sets and old filter-only sets keep their own path. */
export const usesGeneratedPaper = (set: PaperSet) =>
  set.mode === "buckets" ||
  set.mode === "manual" ||
  (set.mode !== "custom" && !set.adaptive && Object.keys(set.bucketCounts ?? {}).length > 0);

const mixed = <T,>(a: T[], rand: () => number) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

// ------------------------------------------------------------ seen history

/** question id → when this student last saw it in this set. */
export type SeenMap = Record<string, number>;
export interface SeenRow { studentId: string; setId: string; questionId: string; lastSeenAt: number }

/** The academic portal is a single-student demo; every attempt belongs to this student. */
export const CURRENT_STUDENT_ID = "student-me";
const SEEN_KEY = "academic.seenQuestions.v1";

/** Unseen first (random), then seen longest ago; ties are random. */
export function freshFirst<Q extends { id: string }>(pool: Q[], seen: SeenMap, rand: () => number = Math.random): Q[] {
  return pool
    .map((q) => ({ q, at: seen[q.id] ?? -1, r: rand() }))
    .sort((a, b) => a.at - b.at || a.r - b.r)
    .map((x) => x.q);
}

/** Adds or refreshes rows for the questions a student saw. Position-pinned questions are never counted. */
export function upsertSeen(
  rows: SeenRow[],
  studentId: string,
  setId: string,
  questions: { id: string; isPinned?: boolean }[],
  at: number,
): SeenRow[] {
  const ids = new Set(questions.filter((q) => !q.isPinned).map((q) => q.id));
  const kept = rows.filter((r) => !(r.studentId === studentId && r.setId === setId && ids.has(r.questionId)));
  return [...kept, ...[...ids].map((questionId) => ({ studentId, setId, questionId, lastSeenAt: at }))];
}

function readSeen(): SeenRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as SeenRow[]) : [];
  } catch {
    return [];
  }
}

/** History is per student per set; questions that left the pool stay here and count again if they return. */
export function loadSeen(studentId: string, setId: string): SeenMap {
  const out: SeenMap = {};
  for (const r of readSeen()) if (r.studentId === studentId && r.setId === setId) out[r.questionId] = r.lastSeenAt;
  return out;
}

/** Always recorded, whether or not the set avoids repeats. Previews never call this. */
export function recordSeen(studentId: string, setId: string, questions: { id: string; isPinned?: boolean }[], at = Date.now()) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(upsertSeen(readSeen(), studentId, setId, questions, at)));
  } catch {
    /* storage unavailable */
  }
}

// ---------------------------------------------------------------- generate

const totalOf = (set: PaperSet) => set.totalQuestions ?? set.questionCount ?? 0;
const keyOf = (bank: PaperSource<PaperQ>["bank"]) => (q: PaperQ) => (bank === "practice" ? q.topicId : q.chapterId);

/**
 * Builds one paper for a student, or null when the bank can't fill it.
 * `studentId` null = admin preview: no history is read, and nothing is ever recorded here.
 * Order: pinned questions → pinned buckets' blocks → other buckets in order → shuffle last.
 */
export function generatePaper<Q extends PaperQ>(set: PaperSet, studentId: string | null, src: PaperSource<Q>): PaperItem<Q>[] | null {
  src = { ...src, eligible: frozenQuestions(set, src.eligible) ?? src.eligible };
  const rand = src.rand ?? Math.random;
  const seen = set.avoidRepeat ? (src.seen ?? (studentId && set.id ? loadSeen(studentId, set.id) : {})) : null;
  const rank = seen ? (pool: Q[]) => freshFirst(pool, seen, rand) : undefined;
  const mode = shuffleModeOf(set);
  const number = (items: Omit<PaperItem<Q>, "position">[]) => items.map((it, i) => ({ ...it, position: i + 1 }));

  if (set.mode === "buckets") {
    const drawn = drawSetPaper(ctxFor(set, src.library, src.eligible), rand, rank);
    if (!drawn) return null;
    const slots = layoutSlots(set.setBuckets ?? [], set.questionPins ?? [], drawn.length);
    const items = drawn.map((question, i) => ({ question, isPinned: slots[i]?.kind === "pin", bucketId: slots[i]?.bucketId ?? null }));
    return number(shuffleSlots(items, slots, mode, rand));
  }

  if (set.mode === "manual") {
    const picks = (set.questionIds ?? [])
      .map((id) => src.eligible.find((q) => q.id === id))
      .filter((q): q is Q => !!q);
    const total = set.totalQuestions ?? picks.length;
    if (picks.length === 0 || picks.length < total) return null;
    const chosen = new Set((rank ? rank(picks) : mixed(picks, rand)).slice(0, total).map((q) => q.id));
    // None = pick order; All = random.
    const ordered = picks.filter((q) => chosen.has(q.id));
    return number((mode === "all" ? mixed(ordered, rand) : ordered).map((question) => ({ question, isPinned: false, bucketId: null })));
  }

  if (!usesGeneratedPaper(set)) return null;
  const bucketOf = (q: Q) => set.published && set.publicationPool
    ? Object.entries(set.publicationPool.bucketQuestionIds).find(([, ids]) => ids.includes(q.id))?.[0]
    : keyOf(src.bank)(q);
  const drawn = drawPaper(
    src.eligible,
    bucketOf,
    {
      bucketCounts: set.bucketCounts ?? {},
      difficultyCounts: set.difficultyMode === "counts" ? (set.difficultyCounts ?? null) : null,
      btlCounts: set.btlMode === "counts" ? (set.btlCounts ?? null) : null,
      total: totalOf(set),
    },
    Math.floor(rand() * 2 ** 31),
    rank,
  );
  if (!drawn) return null;
  // None = draw order; All = random.
  return number((mode === "all" ? mixed(drawn, rand) : drawn).map((question) => ({ question, isPinned: false, bucketId: bucketOf(question) ?? null })));
}

/**
 * "About X fully fresh attempts": the smallest pool ÷ gives across the attached buckets,
 * otherwise pool ÷ total. Null when the set has no countable paper yet.
 */
export function freshAttempts<Q extends PaperQ>(set: PaperSet, src: Pick<PaperSource<Q>, "bank" | "eligible" | "library">): number | null {
  const total = totalOf(set);
  if (set.mode === "buckets") {
    const ctx = ctxFor(set, src.library, src.eligible);
    const per = ctx.rows.filter((r) => r.gives > 0).map((r) => Math.floor((ctx.pools[r.bucketId] ?? []).length / r.gives));
    return per.length ? Math.min(...per) : null;
  }
  if (set.mode === "custom" || set.adaptive || total < 1) return null;
  if (set.mode === "manual") {
    const picks = (set.questionIds ?? []).filter((id) => src.eligible.some((q) => q.id === id));
    return Math.floor(picks.length / total);
  }
  const ids = Object.keys(set.bucketCounts ?? {});
  if (!ids.length) return null;
  const bucketOf = keyOf(src.bank);
  return Math.floor(src.eligible.filter((q) => ids.includes(bucketOf(q) ?? "")).length / total);
}
