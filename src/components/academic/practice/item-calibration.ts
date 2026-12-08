/**
 * Item-side Elo calibration.
 *
 * IRT needs item parameters, and a fresh bank has none — only the author's
 * Easy/Medium/Hard tag. So every exposure nudges the item's difficulty the
 * same way a chess Elo rating moves: an item that able students keep missing
 * drifts harder, an item everyone gets right drifts easier. The nudge shrinks
 * as an item is seen more often, so parameters converge instead of oscillating.
 *
 * No backend yet, so this lives in localStorage next to the attempts.
 */
const KEY = "academic.practice.calibration.v1";

export type ItemCalibration = {
  /** Learned offset applied to the seeded difficulty, on the logit scale. */
  bDrift: number;
  /** How many graded responses this item has contributed. */
  exposures: number;
  correct: number;
};

type Store = Record<string, ItemCalibration>;

let cache: Store | null = null;

function read(): Store {
  if (cache) return cache;
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(store: Store) {
  cache = store;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable — calibration simply does not persist */
  }
}

export function getCalibration(id: string): ItemCalibration | null {
  return read()[id] ?? null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Item-side learning rate: large while an item is new, small once it settles. */
const itemRate = (exposures: number) => clamp(0.35 / (1 + exposures * 0.35), 0.03, 0.35);

/**
 * Record one graded response.
 *
 * `expected` is the model's probability of a correct answer for this learner.
 * Beating expectation makes the item easier; falling short makes it harder.
 */
export function recordExposure(
  id: string,
  score: number,
  expected: number,
): ItemCalibration {
  const store = read();
  const cur = store[id] ?? { bDrift: 0, exposures: 0, correct: 0 };
  const next: ItemCalibration = {
    bDrift: clamp(cur.bDrift + itemRate(cur.exposures) * (score - expected), -1.5, 1.5),
    exposures: cur.exposures + 1,
    correct: cur.correct + (score >= 0.999 ? 1 : 0),
  };
  write({ ...store, [id]: next });
  return next;
}

/** Record a whole attempt at once, in the order the items were served. */
export function recordAttemptExposures(
  entries: { id: string; score: number; expected: number }[],
) {
  const store = read();
  const draft: Store = { ...store };
  for (const e of entries) {
    const cur = draft[e.id] ?? { bDrift: 0, exposures: 0, correct: 0 };
    draft[e.id] = {
      bDrift: clamp(
        cur.bDrift + itemRate(cur.exposures) * (e.score - e.expected),
        -1.5,
        1.5,
      ),
      exposures: cur.exposures + 1,
      correct: cur.correct + (e.score >= 0.999 ? 1 : 0),
    };
  }
  write(draft);
}

export function resetCalibration() {
  write({});
}
