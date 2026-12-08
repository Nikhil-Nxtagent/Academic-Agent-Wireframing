/**
 * Item Response Theory (3PL) layer for the adaptive practice engine.
 *
 * Everything here works on the conventional logit ability scale (roughly
 * -3 .. +3). The rest of the app speaks a 0–1 mastery scale, so the two
 * converters below are the only boundary you need to cross.
 *
 * Pure functions only — no React, no storage.
 */
import type { PracticeQuestion } from "./practice-types";
import { getCalibration } from "./item-calibration";

export const THETA_MIN = -3;
export const THETA_MAX = 3;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** 0–1 mastery scale → logit scale. */
export const toLogit = (unit: number) =>
  clamp((clamp(unit, 0, 1) - 0.5) * 6, THETA_MIN, THETA_MAX);

/** Logit scale → 0–1 mastery scale. */
export const toUnit = (theta: number) =>
  clamp(clamp(theta, THETA_MIN, THETA_MAX) / 6 + 0.5, 0, 1);

export type ItemParams = {
  /** Discrimination — how sharply the item separates ability levels. */
  a: number;
  /** Difficulty on the logit scale. */
  b: number;
  /** Pseudo-guessing — the floor a blind guess gives you. */
  c: number;
};

const BASE_B: Record<PracticeQuestion["difficulty"], number> = {
  easy: -1.0,
  medium: 0.0,
  hard: 1.1,
};

/** Higher-order Bloom levels are harder and usually discriminate better. */
const BLOOM_B: Record<string, number> = {
  remember: -0.45,
  understand: -0.2,
  apply: 0,
  analyze: 0.25,
  analyse: 0.25,
  evaluate: 0.45,
  create: 0.6,
};

const BLOOM_A: Record<string, number> = {
  remember: -0.12,
  understand: -0.05,
  apply: 0,
  analyze: 0.08,
  analyse: 0.08,
  evaluate: 0.12,
  create: 0.15,
};

/**
 * Seed 3PL parameters from what the bank actually tells us about an item
 * (difficulty tag, Bloom level, option count, multi-select), then apply any
 * drift learned from real exposures.
 */
export function itemParams(q: PracticeQuestion): ItemParams {
  const bloom = (q.bloomLevel ?? "").toLowerCase();
  const seedB = (BASE_B[q.difficulty] ?? 0) + (BLOOM_B[bloom] ?? 0) + (q.multi ? 0.25 : 0);
  const seedA = clamp(1.0 + (BLOOM_A[bloom] ?? 0) + (q.multi ? 0.1 : 0), 0.5, 2.0);
  // A multi-select item cannot really be guessed; a 4-option MCQ can be, 1-in-4.
  const options = Math.max(2, q.options.length);
  const seedC = q.multi ? 0.05 : clamp(1 / options, 0.05, 0.35);

  const cal = getCalibration(q.id);
  return {
    a: seedA,
    b: clamp(seedB + (cal?.bDrift ?? 0), THETA_MIN, THETA_MAX),
    c: seedC,
  };
}

/** P(correct | theta) under the 3-parameter logistic model. */
export function probability3PL(theta: number, p: ItemParams): number {
  const z = 1.7 * p.a * (theta - p.b);
  const logistic = 1 / (1 + Math.exp(-z));
  return p.c + (1 - p.c) * logistic;
}

/** Fisher information the item carries at this ability. */
export function itemInformation(theta: number, p: ItemParams): number {
  const prob = probability3PL(theta, p);
  if (prob <= p.c + 1e-6 || prob >= 1 - 1e-6) return 1e-6;
  const factor = (prob - p.c) / (1 - p.c);
  return (1.7 * p.a) ** 2 * ((1 - prob) / prob) * factor ** 2;
}

export type IrtResponse = { params: ItemParams; score: number };

/**
 * Maximum-a-posteriori ability estimate: Newton–Raphson on the log-likelihood
 * with a mild N(0, 2.2^2) prior, so an all-correct or all-wrong run still
 * yields a finite, sensible number instead of running off to infinity.
 *
 * `score` may be fractional (partial credit on multi-select).
 */
export function estimateTheta(responses: IrtResponse[], seed = 0): number {
  if (responses.length === 0) return clamp(seed, THETA_MIN, THETA_MAX);
  const priorVar = 2.2 ** 2;
  let theta = clamp(seed, THETA_MIN, THETA_MAX);

  for (let iter = 0; iter < 30; iter++) {
    let d1 = -theta / priorVar; // prior gradient (mean 0)
    let d2 = -1 / priorVar; // prior curvature
    for (const r of responses) {
      const p = clamp(probability3PL(theta, r.params), 1e-6, 1 - 1e-6);
      // d(lnL)/dθ for the 3PL model, allowing fractional credit in `score`.
      d1 +=
        (1.7 * r.params.a * (r.score - p) * (p - r.params.c)) /
        (p * (1 - r.params.c));
      d2 -= itemInformation(theta, r.params);
    }
    const step = clamp(d1 / -d2, -1, 1);
    theta = clamp(theta + step, THETA_MIN, THETA_MAX);
    if (Math.abs(step) < 1e-4) break;
  }
  return theta;
}

/** Test information at an ability — the sum of what each answered item told us. */
export function testInformation(theta: number, responses: IrtResponse[]): number {
  const prior = 1 / 2.2 ** 2;
  return responses.reduce((sum, r) => sum + itemInformation(theta, r.params), prior);
}

/** Standard error of the ability estimate on the logit scale. */
export function standardErrorIrt(theta: number, responses: IrtResponse[]): number {
  const info = testInformation(theta, responses);
  return info > 0 ? 1 / Math.sqrt(info) : Infinity;
}
