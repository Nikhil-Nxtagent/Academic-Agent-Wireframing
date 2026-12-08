/** Rules shared by the practice set and assessment dialogs, the set cards and both student engines. Pure. */

export type Marking = "full" | "partial";
export type ShuffleMode = "none" | "within" | "all";
export type FilterLevel = "easy" | "medium" | "hard";

/** Set-level filters; they narrow the bank in every question-selection mode and every bucket. */
export interface SetFilters {
  /** A question matches when its chapter OR its topic is listed; both empty = whole subject. */
  filterChapterIds?: string[];
  filterTopicIds?: string[];
  /** Absent = any difficulty. */
  filterDifficulty?: FilterLevel;
  /** Matches a question sitting at any of these levels; empty = any level. */
  filterBtl?: string[];
}

interface FilterQ { chapterId?: string; topicId?: string; difficulty: string; bloomLevel?: string; bloomLevels?: string[] }

export function matchesFilters(f: SetFilters, q: FilterQ): boolean {
  const ch = f.filterChapterIds ?? [];
  const tp = f.filterTopicIds ?? [];
  if (ch.length + tp.length > 0 && !(ch.includes(q.chapterId ?? "") || tp.includes(q.topicId ?? ""))) return false;
  if (f.filterDifficulty && q.difficulty !== f.filterDifficulty) return false;
  const btl = f.filterBtl ?? [];
  if (btl.length) {
    const levels = q.bloomLevels?.length ? q.bloomLevels : q.bloomLevel ? [q.bloomLevel] : [];
    if (!levels.some((l) => btl.includes(l))) return false;
  }
  return true;
}
export const filterPool = <Q extends FilterQ>(f: SetFilters, pool: Q[]): Q[] => pool.filter((q) => matchesFilters(f, q));

// ------------------------------------------------------------------ scoring

/** Practice MCQ (multiple) may override the set's marking; assessments always use the set's. */
export const markingOf = (bank: "practice" | "assessment", setMarking?: Marking, questionMarking?: string): Marking =>
  bank === "practice" && (questionMarking === "full" || questionMarking === "partial") ? questionMarking : (setMarking ?? "full");

export interface OptionScore { earned: number; state: "correct" | "partial" | "wrong" | "unanswered" }

/**
 * Marks for an option question (MCQ single, True/False, MCQ multiple).
 * Any wrong option = wrong (0, or minus `negative`). Exactly the correct set = full marks.
 * Some correct options and no wrong one: Partial gives marks × (correct picked ÷ total correct), Full gives 0 with no negative.
 */
export function scoreOptions(a: {
  picked: number[] | undefined;
  correct: number[];
  marks: number;
  marking?: Marking;
  negative?: number;
}): OptionScore {
  const picked = [...new Set(a.picked ?? [])];
  if (picked.length === 0) return { earned: 0, state: "unanswered" };
  if (picked.some((i) => !a.correct.includes(i))) return { earned: a.negative ? -a.negative : 0, state: "wrong" };
  if (picked.length === a.correct.length) return { earned: a.marks, state: "correct" };
  return { earned: a.marking === "partial" ? (a.marks * picked.length) / a.correct.length : 0, state: "partial" };
}

/** Marks are stored as fractions and shown with 2 decimals. */
export const fmtMarks = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

// --------------------------------------------------------------- form rules

const intIn = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

export interface PracticeFields {
  title: string;
  totalQuestions?: number;
  timeLimitMinutes?: number;
  retakes?: number;
  filterBtl?: string[];
}
export function practiceFieldErrors(d: PracticeFields, usesTotal: boolean): string[] {
  const e: string[] = [];
  const t = d.title.trim().length;
  if (t < 3 || t > 150) e.push("The title must be 3 to 150 characters.");
  if (!(d.filterBtl ?? []).length) e.push("Choose at least one BTL level.");
  if (usesTotal && !intIn(d.totalQuestions, 1, 100)) e.push("Total questions must be 1 to 100.");
  if (!intIn(d.timeLimitMinutes ?? 0, 0, 600)) e.push("Time limit must be 0 to 600 minutes (0 = no limit).");
  if (!intIn(d.retakes ?? 0, 0, 100)) e.push("Retakes must be 0 to 100.");
  return e;
}

export interface AssessmentFields {
  title: string;
  totalQuestions?: number;
  passMark?: number;
  negativeMarking?: number;
  durationMinutes?: number;
  attemptsAllowed?: number;
  opensOn?: string;
  closesOn?: string;
}
export function assessmentFieldErrors(d: AssessmentFields, usesTotal: boolean): string[] {
  const e: string[] = [];
  if (!d.title.trim()) e.push("Give the assessment a title.");
  if (usesTotal && !intIn(d.totalQuestions, 1, 500)) e.push("Total questions must be 1 to 500.");
  const pass = d.passMark ?? 0;
  if (!(pass >= 0 && pass <= 100)) e.push("Pass mark must be 0 to 100%.");
  if (!((d.negativeMarking ?? 0) >= 0)) e.push("Negative marking can't be below 0.");
  if (!intIn(d.durationMinutes, 1, 1440)) e.push("Time must be 1 to 1440 minutes.");
  if (!intIn(d.attemptsAllowed, 1, 100)) e.push("Attempts must be 1 to 100.");
  if (d.opensOn && d.closesOn && d.closesOn <= d.opensOn) e.push("The closing date must be after the opening date.");
  return e;
}

/** One date alone means "open from" / "open until". */
export function windowState(opensOn: string | undefined, closesOn: string | undefined, today: string): "open" | "not_open" | "closed" {
  if (opensOn && today < opensOn) return "not_open";
  if (closesOn && today > closesOn) return "closed";
  return "open";
}

// ----------------------------------------------------------- pick from bank

interface PickQ extends FilterQ { id: string; published?: boolean; active?: boolean }
const qs = (n: number) => `${n} picked question${n === 1 ? " is" : "s are"}`;

/** Pick from bank: picks ≥ total, and every pick is published, active and inside the filters. */
export function pickErrors(ids: string[], total: number, bank: PickQ[], f: SetFilters): string[] {
  const e: string[] = [];
  if (ids.length < total) e.push(`Pick at least ${total} questions; ${ids.length} picked.`);
  let gone = 0, draft = 0, outside = 0;
  for (const id of ids) {
    const q = bank.find((x) => x.id === id);
    if (!q || q.active === false) gone++;
    else if (!q.published) draft++;
    else if (!matchesFilters(f, q)) outside++;
  }
  if (gone) e.push(`${qs(gone)} no longer in the bank. Remove ${gone === 1 ? "it" : "them"} from the picks.`);
  if (draft) e.push(`${qs(draft)} not published.`);
  if (outside) e.push(`${qs(outside)} outside the filters.`);
  return e;
}

/** `n` items at random (original order kept), preferring ones not in `seen`. */
export function pickRandom<T extends { id: string }>(items: T[], n: number, seen?: Set<string>, rand: () => number = Math.random): T[] {
  if (n >= items.length) return items;
  const order = items.map((q, i) => ({ i, k: rand() + (seen?.has(q.id) ? 1 : 0) })).sort((a, b) => a.k - b.k);
  return order.slice(0, n).map((o) => o.i).sort((a, b) => a - b).map((i) => items[i]!);
}

// -------------------------------------------------------------- total marks

/** Every question in a pool must carry the same marks; null when the pool is empty. */
export function equalMarks(pool: { marks: number }[]): { ok: boolean; marks: number; values: number[] } | null {
  if (!pool.length) return null;
  const values = [...new Set(pool.map((q) => q.marks || 1))].sort((a, b) => a - b);
  return { ok: values.length === 1, marks: values[0]!, values };
}
export const unequalMarksMessage = (where: string, values: number[]) =>
  `Questions in ${where} carry different marks (${values.join(", ")}). Give them equal marks so the total can be calculated.`;

/** Total marks = sum of the paper: each part gives `count` questions of equal marks. */
export function totalMarksOf(parts: { where: string; count: number; pool: { marks: number }[] }[]): { total: number | null; errors: string[] } {
  const errors: string[] = [];
  let total = 0;
  let known = parts.length > 0;
  for (const p of parts) {
    const m = equalMarks(p.pool);
    if (!m) { known = false; continue; }
    if (!m.ok) { errors.push(unequalMarksMessage(p.where, m.values)); known = false; continue; }
    total += p.count * m.marks;
  }
  return { total: known ? total : null, errors };
}

// ------------------------------------------------------------------ shuffle

type LegacyShuffle = { shuffleMode?: ShuffleMode; shuffleQuestions?: boolean; mode?: string };
/** Sets saved before Shuffle mode existed keep their old Shuffle questions behaviour. */
export const shuffleModeOf = (s: LegacyShuffle): ShuffleMode => {
  const m = s.shuffleMode ?? (s.mode === "buckets" || s.shuffleQuestions === false ? "none" : "all");
  return m === "within" && s.mode !== "buckets" ? "none" : m;
};

const shuffled = <T,>(a: T[], rand: () => number) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

/**
 * Reorders a Buckets-mode paper. Pinned questions never move and a pinned bucket keeps its positions.
 * within = each bucket's own positions are mixed; all = unpinned positions are mixed across buckets.
 */
export function shuffleSlots<Q>(
  paper: Q[],
  slots: { bucketId: string | null; kind: string }[],
  mode: ShuffleMode,
  rand: () => number = Math.random,
): Q[] {
  if (mode === "none") return paper;
  const out = [...paper];
  const mix = (idx: number[]) => {
    const qs = shuffled(idx.map((i) => paper[i]!), rand);
    idx.forEach((i, k) => { out[i] = qs[k]!; });
  };
  const free = (i: number) => slots[i]?.kind !== "pin";
  if (mode === "all") {
    mix(paper.map((_, i) => i).filter((i) => slots[i]?.kind === "flow"));
    for (const b of new Set(slots.filter((s) => s.kind === "block").map((s) => s.bucketId))) {
      mix(paper.map((_, i) => i).filter((i) => slots[i]?.kind === "block" && slots[i]?.bucketId === b));
    }
  } else {
    for (const b of new Set(slots.map((s) => s.bucketId))) {
      mix(paper.map((_, i) => i).filter((i) => free(i) && slots[i]?.bucketId === b));
    }
  }
  return out;
}
