import solver, { type Model, type SolveResult } from "javascript-lp-solver";

/** Per-bucket question counts for practice sets (topic buckets) and assessments (chapter buckets). */
export type BucketCounts = Record<string, number>;

export const assignedTotal = (counts: BucketCounts) =>
  Object.values(counts).reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0);

/** Fill counts evenly from the total; the remainder goes to the first buckets. */
export function spreadEvenly(ids: string[], total: number, cap?: (id: string) => number): BucketCounts {
  const out: BucketCounts = {};
  if (ids.length === 0) return out;
  if (cap) {
    for (const id of ids) out[id] = 0;
    let rem = Math.max(0, total);
    let open = ids.filter((id) => cap(id) > 0);
    while (rem > 0 && open.length) {
      const share = Math.max(1, Math.floor(rem / open.length));
      for (const id of open) {
        if (rem <= 0) break;
        const add = Math.min(share, cap(id) - out[id]!, rem);
        out[id]! += add; rem -= add;
      }
      open = open.filter((id) => out[id]! < cap(id));
    }
    return out;
  }
  const base = Math.floor(Math.max(0, total) / ids.length);
  let rem = Math.max(0, total) - base * ids.length;
  for (const id of ids) {
    out[id] = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;
  }
  return out;
}

/** Bucket errors in the order they should be fixed. `label` is "Topic" or "Chapter". */
export function bucketErrors(
  counts: BucketCounts,
  total: number,
  label: "Topic" | "Chapter",
  nameOf: (id: string) => string,
  availableOf?: (id: string) => number,
): string[] {
  const ids = Object.keys(counts);
  const lower = label.toLowerCase();
  if (ids.length === 0) return [`Select at least one ${lower}.`];
  const errs: string[] = [];
  for (const id of ids) {
    const k = counts[id];
    if (!k || k < 1) errs.push(`Enter how many questions to take from ${nameOf(id)}, or unselect it.`);
    else if (availableOf && k > availableOf(id)) errs.push(`Only ${availableOf(id)} questions in ${nameOf(id)}; ${k} entered.`);
  }
  const sum = assignedTotal(counts);
  if (sum !== total) errs.push(`${label} counts add up to ${sum}; the total is ${total}.`);
  return errs;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function shuffled<T>(arr: T[], next: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Draw counts[b] questions at random from each selected bucket. Questions
 * passing `prefer` (difficulty/Bloom filters) are drawn first, the rest top up.
 */
export function drawFromBuckets<Q>(
  pool: Q[],
  counts: BucketCounts,
  bucketOf: (q: Q) => string | undefined,
  seed: number,
  prefer: (q: Q) => boolean = () => true,
): Q[] {
  const next = rng(seed);
  const out: Q[] = [];
  for (const [id, n] of Object.entries(counts)) {
    if (!n || n < 1) continue;
    const inBucket = pool.filter((q) => bucketOf(q) === id);
    const ordered = [
      ...shuffled(inBucket.filter(prefer), next),
      ...shuffled(inBucket.filter((q) => !prefer(q)), next),
    ];
    out.push(...ordered.slice(0, n));
  }
  return out;
}

// ---------------------------------------------------------------- difficulty

export type Level = "easy" | "medium" | "hard";
export const LEVELS: Level[] = ["easy", "medium", "hard"];
export const LEVEL_LABEL: Record<Level, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
export type DifficultyCounts = Record<Level, number>;

export const BTL_LEVELS = ["remember", "understand", "apply", "analyze", "evaluate", "create"] as const;
export type BtlLevel = typeof BTL_LEVELS[number];
export type BtlCounts = Record<BtlLevel, number>;
export const ZERO_BTL: BtlCounts = { remember: 0, understand: 0, apply: 0, analyze: 0, evaluate: 0, create: 0 };
export const btlName = (level: BtlLevel) => `BTL-${BTL_LEVELS.indexOf(level) + 1}`;
export const validBtl = (level: unknown): level is BtlLevel => BTL_LEVELS.some((b) => b === level);

export interface PaperSpec {
  bucketCounts: BucketCounts;
  /** undefined / "any" = no difficulty constraint. */
  difficultyCounts?: DifficultyCounts | null;
  btlCounts?: BtlCounts | null;
  total: number;
}
interface PoolQ { difficulty?: string; bloomLevel?: string }
const levelOf = (q: PoolQ): Level => (q.difficulty === "easy" || q.difficulty === "hard" ? q.difficulty : "medium");

/** Max-flow allocation of bucket × level counts. Returns alloc[bucket][level] and per-level flow. */
function allocate(
  avail: Record<string, DifficultyCounts>,
  counts: BucketCounts,
  need: DifficultyCounts,
  next: () => number,
) {
  const ids = shuffled(Object.keys(counts), next);
  const alloc: Record<string, DifficultyCounts> = {};
  for (const id of ids) alloc[id] = { easy: 0, medium: 0, hard: 0 };
  const rowLeft = (b: string) => (counts[b] ?? 0) - LEVELS.reduce((s, l) => s + alloc[b]![l], 0);
  const colLeft = (l: Level) => need[l] - ids.reduce((s, b) => s + alloc[b]![l], 0);
  // Augmenting paths: source → bucket → level (→ bucket via reverse edge → level …) → sink.
  const augment = (): boolean => {
    const seen = new Set<string>();
    const dfs = (b: string): boolean => {
      for (const l of shuffled(LEVELS, next)) {
        if (alloc[b]![l] >= (avail[b]?.[l] ?? 0)) continue;
        const key = `L:${l}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (colLeft(l) > 0) { alloc[b]![l]++; return true; }
        for (const b2 of ids) {
          if (b2 === b || alloc[b2]![l] <= 0 || seen.has(`B:${b2}`)) continue;
          seen.add(`B:${b2}`);
          // b2 gives up one l slot (to b) and finds another level for itself.
          alloc[b2]![l]--;
          if (dfs(b2)) { alloc[b]![l]++; return true; }
          alloc[b2]![l]++;
        }
      }
      return false;
    };
    for (const b of ids) if (rowLeft(b) > 0) { seen.clear(); seen.add(`B:${b}`); if (dfs(b)) return true; }
    return false;
  };
  while (augment()) { /* keep augmenting */ }
  const flow = { easy: 0, medium: 0, hard: 0 } as DifficultyCounts;
  for (const b of ids) for (const l of LEVELS) flow[l] += alloc[b]![l];
  return { alloc, flow };
}

/** Integer cells preserve all three margins; a layered flow cannot enforce three-way counts. */
function allocateBtl<Q extends PoolQ>(pool: Q[], bucketOf: (q: Q) => string | undefined, spec: PaperSpec, next: () => number, partial = false, target?: BtlLevel, rank?: (qs: Q[]) => Q[]) {
  const cells = new Map<string, { bucket: string; level: Level; btl: BtlLevel; questions: Q[] }>();
  for (const q of pool) {
    const bucket = bucketOf(q);
    if (!bucket || !(bucket in spec.bucketCounts) || !validBtl(q.bloomLevel)) continue;
    const level = levelOf(q);
    const key = JSON.stringify([bucket, level, q.bloomLevel]);
    const cell = cells.get(key) ?? { bucket, level, btl: q.bloomLevel, questions: [] };
    cell.questions.push(q);
    cells.set(key, cell);
  }
  const model: Model = { optimize: "score", opType: "max", constraints: {}, variables: {}, ints: {} };
  for (const [b, n] of Object.entries(spec.bucketCounts)) model.constraints[`bucket:${b}`] = partial ? { max: n } : { equal: n };
  if (spec.difficultyCounts) for (const l of LEVELS) model.constraints[`level:${l}`] = partial ? { max: spec.difficultyCounts[l] } : { equal: spec.difficultyCounts[l] };
  if (spec.btlCounts) for (const b of BTL_LEVELS) model.constraints[`btl:${b}`] = partial && (!target || b === target) ? { max: spec.btlCounts[b] } : { equal: spec.btlCounts[b] };
  const entries = [...cells.values()];
  entries.forEach((cell, i) => {
    const key = `cell${i}`;
    model.constraints[key] = { max: cell.questions.length };
    model.variables[key] = { score: partial ? 1 + (cell.btl === target ? 1 / (spec.total + 1) : 0) : next(), [key]: 1, [`bucket:${cell.bucket}`]: 1, [`level:${cell.level}`]: 1, [`btl:${cell.btl}`]: 1 };
    if (model.ints) model.ints[key] = 1;
  });
  const result = solver.Solve(model) as SolveResult;
  const out: Q[] = [];
  const flow = { ...ZERO_BTL };
  entries.forEach((cell, i) => {
    const value = result[`cell${i}`];
    const n = typeof value === "number" ? Math.round(value) : 0;
    flow[cell.btl] += n;
    out.push(...(rank ? rank(cell.questions) : shuffled(cell.questions, next)).slice(0, n));
  });
  return { feasible: result.feasible, out, flow };
}

/** Bank checks for a paper. `label` is "chapter" or "topic". Empty array = buildable. */
export function paperErrors<Q extends PoolQ>(
  pool: Q[],
  bucketOf: (q: Q) => string | undefined,
  spec: PaperSpec,
  label: "chapter" | "topic",
  nameOf: (id: string) => string,
  availableOf?: (id: string) => number,
): string[] {
  const { bucketCounts: counts, difficultyCounts: dc, total } = spec;
  const ids = Object.keys(counts);
  const avail: Record<string, DifficultyCounts> = {};
  for (const id of ids) avail[id] = { easy: 0, medium: 0, hard: 0 };
  for (const q of pool) {
    const b = bucketOf(q);
    if (b && avail[b]) avail[b]![levelOf(q)]++;
  }
  const bucketN = (b: string) => LEVELS.reduce((s, l) => s + avail[b]![l], 0);
  const errs: string[] = [];
  const inSel = ids.reduce((s, b) => s + bucketN(b), 0);
  if (inSel < total) errs.push(`Only ${inSel} questions in the selected ${label}s; total is ${total}.`);
  for (const b of ids) {
    const k = counts[b] ?? 0;
    if (bucketN(b) < k) errs.push(`Only ${bucketN(b)} questions in ${nameOf(b)}; ${k} needed.`);
  }
  if (dc) {
  const sum = LEVELS.reduce((s, l) => s + (dc[l] || 0), 0);
  if (sum !== total) errs.push(`Difficulty counts add up to ${sum}; the total is ${total}.`);
  for (const l of LEVELS) {
    const n = ids.reduce((s, b) => s + avail[b]![l], 0);
    if (n < (dc[l] || 0)) errs.push(`Only ${n} ${LEVEL_LABEL[l]} questions in the selected ${label}s; ${dc[l]} needed.`);
  }
  }
  const bc = spec.btlCounts;
  if (bc) {
    const sum = BTL_LEVELS.reduce((s, b) => s + (bc[b] || 0), 0);
    if (sum !== total) errs.push(`BTL counts add up to ${sum}; the total is ${total}.`);
    for (const b of BTL_LEVELS) {
      const n = pool.filter((q) => ids.includes(bucketOf(q) ?? "") && q.bloomLevel === b).length;
      if (n < bc[b]) errs.push(`Only ${n} ${btlName(b)} questions in the selected chapters; ${bc[b]} needed.`);
    }
  }
  if (errs.length) return errs;
  if (bc) {
    if (allocateBtl(pool, bucketOf, spec, rng(1)).feasible) return [];
    const gaps = BTL_LEVELS.filter((b) => bc[b] > 0).map((b) => {
      const { flow, feasible } = allocateBtl(pool, bucketOf, spec, rng(1), true, b);
      return { b, n: flow[b], gap: feasible ? bc[b] - flow[b] : 0 };
    }).filter((g) => g.gap > 0).sort((a, b) => b.gap - a.gap);
    const partial = allocateBtl(pool, bucketOf, spec, rng(1), true);
    const fallback = BTL_LEVELS.map((b) => ({ b, n: partial.flow[b], gap: bc[b] - partial.flow[b] })).sort((a, b) => b.gap - a.gap);
    const gap = gaps[0] ?? fallback[0];
    if (gap) errs.push(`Can't build a paper: ${btlName(gap.b)} needs ${bc[gap.b]}, but only ${gap.n} ${btlName(gap.b)} questions fit the other counts.`);
    return errs;
  }
  if (!dc) return errs;
  const { flow } = allocate(avail, counts, dc, rng(1));
  const short = LEVELS.filter((l) => flow[l] < dc[l]).sort((a, b) => (dc[b] - flow[b]) - (dc[a] - flow[a]))[0];
  if (short) {
    const L = LEVEL_LABEL[short];
    errs.push(
      `Can't build a paper with these counts: ${L} needs ${dc[short]}, but only ${flow[short]} ${L} questions fit the ${label} counts. Lower ${L} or change the ${label} counts.`,
    );
  }
  return errs;
}

/**
 * Fresh random draw meeting bucket counts and (optionally) difficulty counts. Null when impossible.
 * `rank` replaces the random order inside each cell (used to serve unseen questions first).
 */
export function drawPaper<Q extends PoolQ>(
  pool: Q[],
  bucketOf: (q: Q) => string | undefined,
  spec: PaperSpec,
  seed: number,
  rank?: (qs: Q[]) => Q[],
): Q[] | null {
  const next = rng(seed);
  const order = (qs: Q[]) => (rank ? rank(qs) : shuffled(qs, next));
  if (assignedTotal(spec.bucketCounts) !== spec.total || spec.total < 1) return null;
  if (spec.difficultyCounts && LEVELS.reduce((s, l) => s + (spec.difficultyCounts?.[l] ?? 0), 0) !== spec.total) return null;
  if (spec.btlCounts) {
    if (BTL_LEVELS.reduce((s, b) => s + (spec.btlCounts?.[b] ?? 0), 0) !== spec.total) return null;
    const result = allocateBtl(pool, bucketOf, spec, next, false, undefined, rank);
    return result.feasible && result.out.length === spec.total ? result.out : null;
  }
  const ids = Object.keys(spec.bucketCounts);
  const cells = new Map<string, Q[]>();
  const avail: Record<string, DifficultyCounts> = {};
  for (const id of ids) avail[id] = { easy: 0, medium: 0, hard: 0 };
  for (const q of pool) {
    const b = bucketOf(q);
    if (!b || !avail[b]) continue;
    const l = levelOf(q);
    avail[b]![l]++;
    const k = `${b}|${l}`;
    cells.set(k, [...(cells.get(k) ?? []), q]);
  }
  const out: Q[] = [];
  if (!spec.difficultyCounts) {
    for (const b of ids) {
      const all = LEVELS.flatMap((l) => cells.get(`${b}|${l}`) ?? []);
      const n = spec.bucketCounts[b] ?? 0;
      if (all.length < n) return null;
      out.push(...order(all).slice(0, n));
    }
    return out;
  }
  const { alloc, flow } = allocate(avail, spec.bucketCounts, spec.difficultyCounts, next);
  if (LEVELS.some((l) => flow[l] < spec.difficultyCounts![l])) return null;
  for (const b of ids) for (const l of LEVELS) {
    out.push(...order(cells.get(`${b}|${l}`) ?? []).slice(0, alloc[b]![l]));
  }
  return out;
}

/** Expected Bloom share (%) of a paper, from each bucket's pool mix weighted by its count. */
export function expectedBloom<Q extends PoolQ>(
  pool: Q[],
  bucketOf: (q: Q) => string | undefined,
  counts: BucketCounts,
  order: string[],
): { level: string; pct: number }[] {
  const tot = assignedTotal(counts);
  if (!tot) return [];
  const acc: Record<string, number> = {};
  for (const [b, n] of Object.entries(counts)) {
    const inB = pool.filter((q) => bucketOf(q) === b);
    if (!inB.length) continue;
    for (const q of inB) acc[q.bloomLevel ?? ""] = (acc[q.bloomLevel ?? ""] ?? 0) + n / inB.length;
  }
  return order.map((level) => ({ level, pct: Math.round(((acc[level] ?? 0) / tot) * 100) }));
}
