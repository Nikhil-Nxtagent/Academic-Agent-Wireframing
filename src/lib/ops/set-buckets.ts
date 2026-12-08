import type { PublishedPoolSet } from "./published-pool";
/** Named buckets attached to a practice set / assessment (Question selection = Buckets). Pure rules, shared by forms, cards and attempt draws. */

export interface BucketRule {
  chapterId?: string;
  topicId?: string;
  difficulty?: "easy" | "medium" | "hard";
  /** Response type (question type). */
  type?: string;
}
/** One attached bucket; array order is the sort order. */
export interface SetBucket {
  bucketId: string;
  /** Questions this bucket gives to every paper (1–500). */
  gives: number;
  /** Extra rule: bank questions matching it join the pool. */
  rule?: BucketRule;
  /** Pin at position: the bucket owns positions from here for as many as it gives. */
  pinnedPosition?: number;
}
/** A question fixed at one position in every paper. */
export interface QuestionPin { bucketId: string; questionId: string; position: number }

export interface PoolQ { id: string; chapterId?: string; topicId?: string; difficulty: string; type: string }

export const MAX_SET_BUCKETS = 50;
export const MAX_GIVES = 500;

export const hasRule = (r?: BucketRule) => !!r && !!(r.chapterId || r.topicId || r.difficulty || r.type);
export const ruleMatches = (r: BucketRule | undefined, q: PoolQ) =>
  hasRule(r) &&
  (!r!.chapterId || q.chapterId === r!.chapterId) &&
  (!r!.topicId || q.topicId === r!.topicId) &&
  (!r!.difficulty || q.difficulty === r!.difficulty) &&
  (!r!.type || q.type === r!.type);

/**
 * Pool = (bucket questions + rule matches) ∩ eligible, where `eligible` is the bank
 * already narrowed to the set's filters, published and active questions.
 */
export function poolOf<Q extends PoolQ>(row: SetBucket, memberIds: string[], eligible: Q[]): Q[] {
  const members = new Set(memberIds);
  return eligible.filter((q) => members.has(q.id) || ruleMatches(row.rule, q));
}

export interface SetBucketsCtx<Q extends PoolQ = PoolQ> {
  total: number;
  rows: SetBucket[];
  pins: QuestionPin[];
  /** Pool per attached bucket (see poolOf). */
  pools: Record<string, Q[]>;
  /** Library questions per attached bucket. */
  members: Record<string, string[]>;
  nameOf: (bucketId: string) => string;
}

const blockOf = (r: SetBucket) =>
  r.pinnedPosition === undefined ? null : { start: r.pinnedPosition, end: r.pinnedPosition + Math.max(r.gives, 1) - 1 };
/** Shared by the overlap error and the eligibility panel. */
export const ONE_BUCKET_RULE = "A question may be in only one bucket of a set.";
const plural = (n: number) => `${n} question${n === 1 ? "" : "s"}`;

/** Two attached buckets that share library questions (a question may be in only one bucket of a set). */
export function memberClash(
  bucketId: string,
  rows: SetBucket[],
  members: Record<string, string[]>,
): { otherId: string; count: number } | null {
  const mine = new Set(members[bucketId] ?? []);
  for (const r of rows) {
    if (r.bucketId === bucketId) continue;
    const count = (members[r.bucketId] ?? []).filter((id) => mine.has(id)).length;
    if (count > 0) return { otherId: r.bucketId, count };
  }
  return null;
}

/**
 * How many of the paper's positions can be filled with different questions when every
 * bucket must give its count and a question is used once (buckets may share rule matches).
 */
export function fillable<Q extends PoolQ>(rows: SetBucket[], pools: Record<string, Q[]>): number {
  const slots = rows.flatMap((r) => Array.from({ length: Number.isInteger(r.gives) ? Math.min(Math.max(r.gives, 0), MAX_GIVES) : 0 }, () => r.bucketId));
  const owner = new Map<string, number>();
  const place = (s: number, seen: Set<string>): boolean => {
    const id = slots[s];
    if (!id) return false;
    for (const q of pools[id] ?? []) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      const o = owner.get(q.id);
      if (o === undefined || place(o, seen)) { owner.set(q.id, s); return true; }
    }
    return false;
  };
  let filled = 0;
  for (let s = 0; s < slots.length; s++) if (place(s, new Set())) filled++;
  return filled;
}

/** Every blocking problem (`errors`) and non-blocking flag (`warnings`) for the attached buckets and pins. */
export function checkSetBuckets<Q extends PoolQ>(c: SetBucketsCtx<Q>): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { rows, pins, total, nameOf } = c;
  if (rows.length === 0) return { errors: ["Attach at least one bucket."], warnings };
  if (rows.length > MAX_SET_BUCKETS) errors.push(`A set takes at most ${MAX_SET_BUCKETS} buckets.`);
  const ids = rows.map((r) => r.bucketId);
  ids.forEach((id, i) => { if (ids.indexOf(id) !== i) errors.push(`${nameOf(id)} is attached twice.`); });

  let sum = 0;
  for (const r of rows) {
    const name = nameOf(r.bucketId);
    if (!Number.isInteger(r.gives) || r.gives < 1 || r.gives > MAX_GIVES) {
      errors.push(`Set how many questions ${name} gives (1–${MAX_GIVES}).`);
      continue;
    }
    sum += r.gives;
    const n = (c.pools[r.bucketId] ?? []).length;
    if (n < r.gives) errors.push(`Only ${n} questions in ${name}; ${r.gives} needed.`);
  }
  if (sum !== total) errors.push(`Bucket counts add up to ${sum}; the total is ${total}.`);

  // A question may sit in only one bucket of a set; rule matches that overlap are only flagged.
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]!, b = rows[j]!;
      const am = new Set(c.members[a.bucketId] ?? []);
      const shared = (c.members[b.bucketId] ?? []).filter((id) => am.has(id));
      if (shared.length) {
        errors.push(`${plural(shared.length)} in both ${nameOf(a.bucketId)} and ${nameOf(b.bucketId)}. ${ONE_BUCKET_RULE}`);
      }
      const ap = new Set((c.pools[a.bucketId] ?? []).map((q) => q.id));
      const overlap = (c.pools[b.bucketId] ?? []).filter((q) => ap.has(q.id) && !shared.includes(q.id)).length;
      if (overlap) warnings.push(`Rule overlap: ${plural(overlap)} fit both ${nameOf(a.bucketId)} and ${nameOf(b.bucketId)}; each is used only once.`);
    }
  }

  // ----- Pinning -----
  const blocks = rows.flatMap((r) => {
    const b = blockOf(r);
    return b ? [{ ...b, id: r.bucketId }] : [];
  });
  for (const b of blocks) {
    if (!Number.isInteger(b.start) || b.start < 1 || b.end > total) {
      errors.push(`${nameOf(b.id)} pinned at ${b.start} needs positions ${b.start}–${b.end}; the paper has ${total}.`);
    }
  }
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i]!, b = blocks[j]!;
      if (a.start <= b.end && b.start <= a.end) {
        errors.push(`${nameOf(a.id)} (${a.start}–${a.end}) and ${nameOf(b.id)} (${b.start}–${b.end}) overlap.`);
      }
    }
  }
  const seenPos = new Set<number>();
  const seenQ = new Set<string>();
  const perBucket = new Map<string, number>();
  for (const p of pins) {
    const row = rows.find((r) => r.bucketId === p.bucketId);
    if (!row) { errors.push(`A pinned question belongs to a bucket that is not attached (position ${p.position}).`); continue; }
    const name = nameOf(p.bucketId);
    if (!Number.isInteger(p.position) || p.position < 1 || p.position > total) {
      errors.push(`A question of ${name} is pinned at ${p.position}; positions run 1–${total}.`);
    }
    if (seenPos.has(p.position)) errors.push(`Position ${p.position} is pinned more than once.`);
    seenPos.add(p.position);
    if (seenQ.has(p.questionId)) errors.push(`A question of ${name} is pinned more than once.`);
    seenQ.add(p.questionId);
    perBucket.set(p.bucketId, (perBucket.get(p.bucketId) ?? 0) + 1);
    if (!(c.pools[p.bucketId] ?? []).some((q) => q.id === p.questionId)) {
      errors.push(`The question pinned at ${p.position} is not in ${name}'s pool any more.`);
    }
    const other = blocks.find((b) => b.id !== p.bucketId && p.position >= b.start && p.position <= b.end);
    if (other) errors.push(`The question pinned at ${p.position} sits inside ${nameOf(other.id)}'s positions (${other.start}–${other.end}).`);
    const own = blocks.find((b) => b.id === p.bucketId);
    if (own && (p.position < own.start || p.position > own.end)) {
      errors.push(`${name} owns positions ${own.start}–${own.end}; its question pinned at ${p.position} must be inside them.`);
    }
  }
  for (const [id, n] of perBucket) {
    const row = rows.find((r) => r.bucketId === id)!;
    if (n > row.gives) errors.push(`${nameOf(id)} has ${n} pinned questions but gives ${row.gives}.`);
  }
  return { errors: [...new Set(errors)], warnings };
}

export interface Slot { bucketId: string | null; kind: "pin" | "block" | "flow" | "empty"; questionId?: string }

/** Who owns each position 1..total: pinned questions, pinned bucket blocks, then the other buckets in order. */
export function layoutSlots(rows: SetBucket[], pins: QuestionPin[], total: number): Slot[] {
  const slots: Slot[] = Array.from({ length: Math.max(total, 0) }, () => ({ bucketId: null, kind: "empty" as const }));
  for (const r of rows) {
    const b = blockOf(r);
    if (!b) continue;
    for (let p = b.start; p <= b.end; p++) {
      const s = slots[p - 1];
      if (s && s.kind === "empty") slots[p - 1] = { bucketId: r.bucketId, kind: "block" };
    }
  }
  for (const p of pins) {
    if (slots[p.position - 1]) slots[p.position - 1] = { bucketId: p.bucketId, kind: "pin", questionId: p.questionId };
  }
  let cursor = 0;
  for (const r of rows) {
    if (r.pinnedPosition !== undefined) continue;
    let need = r.gives - pins.filter((p) => p.bucketId === r.bucketId).length;
    while (need > 0 && cursor < slots.length) {
      if (slots[cursor]!.kind === "empty") { slots[cursor] = { bucketId: r.bucketId, kind: "flow" }; need--; }
      cursor++;
    }
  }
  return slots;
}

const mixed = <T,>(a: T[], rand: () => number) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};
const FILL_ORDER: Record<Slot["kind"], number> = { pin: 0, block: 1, flow: 2, empty: 3 };

/**
 * One paper in position order, or null when the buckets can't fill it.
 * Filled in order: pinned questions, pinned buckets' blocks, then the other buckets' free positions.
 * `order` ranks each bucket's own pool (default: random); a question is never used twice.
 */
export function drawSetPaper<Q extends PoolQ>(
  c: SetBucketsCtx<Q>,
  rand: () => number = Math.random,
  order?: (pool: Q[]) => Q[],
): Q[] | null {
  if (checkSetBuckets(c).errors.length) return null;
  const slots = layoutSlots(c.rows, c.pins, c.total);
  const fill = slots.map((_, i) => i).sort((a, b) => FILL_ORDER[slots[a]!.kind] - FILL_ORDER[slots[b]!.kind] || a - b);
  const pinned = new Set(c.pins.map((p) => p.questionId));
  for (let attempt = 0; attempt < 20; attempt++) {
    // Overlapping pools can dead-end a ranked draw: the later tries fall back to a random order.
    const rankOf = order && attempt < 10 ? order : (pool: Q[]) => mixed(pool, rand);
    const used = new Set(pinned);
    const ranked = Object.fromEntries(c.rows.map((r) => [r.bucketId, rankOf(c.pools[r.bucketId] ?? [])]));
    const paper: (Q | undefined)[] = slots.map(() => undefined);
    let ok = true;
    for (const i of fill) {
      const s = slots[i]!;
      const pool = s.bucketId ? (ranked[s.bucketId] ?? []) : [];
      const q = s.kind === "pin" ? pool.find((x) => x.id === s.questionId) : pool.find((x) => !used.has(x.id));
      if (!q) { ok = false; break; }
      used.add(q.id);
      paper[i] = q;
    }
    if (ok) return paper as Q[];
  }
  return null;
}

type UsingSet = { title: string; published?: boolean; active?: boolean; mode?: string; setBuckets?: SetBucket[] };
/** Sets / assessments in Buckets mode that attach this bucket. */
export const setsUsing = <S extends UsingSet>(bucketId: string, sets: S[]): S[] =>
  sets.filter((s) => s.active !== false && s.mode === "buckets" && (s.setBuckets ?? []).some((r) => r.bucketId === bucketId));

type LibraryBucket = { id: string; name: string; questionIds: string[]; active?: boolean };
type BucketSet = PublishedPoolSet & { totalQuestions?: number; questionCount?: number; setBuckets?: SetBucket[]; questionPins?: QuestionPin[] };

/** Builds the check/draw context for a set from the bucket library and the eligible bank questions. */
export function ctxFor<Q extends PoolQ>(set: BucketSet, library: LibraryBucket[], eligible: Q[]): SetBucketsCtx<Q> {
  const rows = set.setBuckets ?? [];
  const lib = (id: string) => library.find((b) => b.id === id && b.active !== false);
  const members = Object.fromEntries(rows.map((r) => [r.bucketId, lib(r.bucketId)?.questionIds ?? []]));
  return {
    total: set.totalQuestions ?? set.questionCount ?? 0,
    rows,
    pins: set.questionPins ?? [],
    members,
    pools: Object.fromEntries(rows.map((r) => [r.bucketId,
      set.published && set.publicationPool
        ? eligible.filter((q) => (set.publicationPool?.bucketQuestionIds[r.bucketId] ?? []).includes(q.id))
        : poolOf(r, members[r.bucketId] ?? [], eligible),
    ])),
    nameOf: (id) => lib(id)?.name ?? "Removed bucket",
  };
}
