/**
 * Computer-adaptive practice testing — hybrid Elo + IRT.
 *
 * Two estimators, each used where it is genuinely better:
 *
 *  - **Elo** is instant and stable from the very first answer, so it drives
 *    the warm-up and seeds the IRT solver. It is also what keeps item
 *    difficulty calibrated over time (see `item-calibration.ts`).
 *  - **IRT (3PL)** takes over once there are a few responses: it re-fits the
 *    whole answer history, so the score no longer depends on the order the
 *    questions came in, it weights each item by how informative it actually
 *    is, and it yields a real standard error for the stopping rule.
 *
 * Everything here is pure and deterministic — the player calls it after each
 * answer to decide what to serve next and when to stop.
 */
import type { PracticeQuestion } from "./practice-types";
import type { AnswerMap } from "./attempt-store";
import {
  estimateTheta,
  itemInformation,
  itemParams,
  probability3PL,
  standardErrorIrt,
  toLogit,
  toUnit,
  type IrtResponse,
} from "./irt";

export type AdaptiveConfig = {
  /** Ability the learner is assumed to start at. */
  start: "easy" | "medium" | "hard";
  /** Maximum number of questions served. */
  length: number;
  /** Never stop before this many questions. */
  minQuestions: number;
  /** Stop as soon as the mastery estimate is confident enough. */
  earlyStop: boolean;
  /** How the picker balances topics. */
  coverage: "spread" | "weakest";
  /** How tight the standard error must be before an early stop. */
  precision?: "standard" | "high";
};

export const DEFAULT_ADAPTIVE: AdaptiveConfig = {
  start: "medium",
  length: 12,
  minQuestions: 6,
  earlyStop: true,
  coverage: "spread",
  precision: "standard",
};

/** Standard-error stopping thresholds on the logit scale. */
export const SE_TARGET: Record<"standard" | "high", number> = {
  standard: 0.48,
  high: 0.38,
};

const START_THETA: Record<AdaptiveConfig["start"], number> = {
  easy: 0.3,
  medium: 0.5,
  hard: 0.7,
};

const BASE_DIFFICULTY: Record<PracticeQuestion["difficulty"], number> = {
  easy: 0.3,
  medium: 0.55,
  hard: 0.8,
};

const BLOOM_NUDGE: Record<string, number> = {
  remember: -0.08,
  understand: -0.04,
  apply: 0.0,
  analyze: 0.04,
  analyse: 0.04,
  evaluate: 0.08,
  create: 0.1,
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Item difficulty b on the same 0–1 scale as ability (display + Elo warm-up). */
export function itemDifficulty(q: PracticeQuestion): number {
  const base = BASE_DIFFICULTY[q.difficulty] ?? 0.55;
  const nudge = BLOOM_NUDGE[(q.bloomLevel ?? "").toLowerCase()] ?? 0;
  const multi = q.multi ? 0.04 : 0;
  return clamp(base + nudge + multi, 0.08, 0.95);
}

/** Probability the learner at ability `theta` answers item `b` correctly. */
export function expectedScore(theta: number, b: number, k = 6): number {
  return 1 / (1 + Math.exp(-k * (theta - b)));
}

/** 0–1 credit for an answer, with partial credit on multi-select items. */
export function answerScore(q: PracticeQuestion, given: number[] | undefined): number {
  if (!given || given.length === 0) return 0;
  const correct = new Set(q.correctIndexes);
  if (!q.multi) return correct.has(given[0]) ? 1 : 0;
  const hits = given.filter((i) => correct.has(i)).length;
  const misses = given.filter((i) => !correct.has(i)).length;
  return clamp((hits - misses) / Math.max(1, correct.size), 0, 1);
}

/** Learning rate decays as the estimate settles. */
export const learningRate = (served: number) => clamp(0.18 - served * 0.012, 0.06, 0.18);

/** One Elo step on the 0–1 scale. */
export function updateAbility(
  theta: number,
  q: PracticeQuestion,
  given: number[] | undefined,
  served: number,
): number {
  const b = itemDifficulty(q);
  const p = expectedScore(theta, b);
  const s = answerScore(q, given);
  return clamp(theta + learningRate(served) * (s - p), 0.02, 0.98);
}

export function startingAbility(cfg: AdaptiveConfig): number {
  return START_THETA[cfg.start] ?? 0.5;
}

/** Pure Elo ability after replaying every served answer in order. */
export function eloAbility(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): number {
  let theta = startingAbility(cfg);
  served.forEach((q, i) => {
    theta = updateAbility(theta, q, answers[q.id], i);
  });
  return theta;
}

/** Only items the learner actually responded to can inform the IRT fit. */
export function irtResponses(
  served: PracticeQuestion[],
  answers: AnswerMap,
): IrtResponse[] {
  return served
    .filter((q) => (answers[q.id] ?? []).length > 0)
    .map((q) => ({ params: itemParams(q), score: answerScore(q, answers[q.id]) }));
}

/** How much weight the IRT estimate carries — ramps in over the first items. */
export const irtWeight = (answered: number) => clamp((answered - 1) / 4, 0, 1);

export type AbilityEstimate = {
  /** Blended ability on the 0–1 mastery scale. */
  unit: number;
  /** Blended ability on the logit scale. */
  logit: number;
  /** Standard error of the estimate, logit scale. */
  se: number;
  /** How many responses fed the estimate. */
  answered: number;
  eloUnit: number;
  irtLogit: number;
};

/**
 * The hybrid estimate: Elo alone at the start, IRT once there is evidence,
 * blended in between so the difficulty ladder never jumps.
 */
export function estimateAbility(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): AbilityEstimate {
  const elo = eloAbility(cfg, served, answers);
  const responses = irtResponses(served, answers);
  const eloLogit = toLogit(elo);
  const irt = estimateTheta(responses, eloLogit);
  const w = irtWeight(responses.length);
  const logit = w * irt + (1 - w) * eloLogit;
  return {
    unit: toUnit(logit),
    logit,
    se: standardErrorIrt(logit, responses),
    answered: responses.length,
    eloUnit: elo,
    irtLogit: irt,
  };
}

/** Backwards-compatible 0–1 ability (now hybrid rather than pure Elo). */
export function abilityAfter(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): number {
  return estimateAbility(cfg, served, answers).unit;
}

/** Standard error of the current estimate, logit scale. */
export function standardError(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): number {
  return estimateAbility(cfg, served, answers).se;
}

export function shouldStop(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
  poolLeft: number,
): boolean {
  if (poolLeft <= 0) return true;
  if (served.length >= cfg.length) return true;
  if (!cfg.earlyStop) return false;
  if (served.length < Math.max(3, cfg.minQuestions)) return false;
  const { se, answered } = estimateAbility(cfg, served, answers);
  if (answered < 3) return false;
  return se < SE_TARGET[cfg.precision ?? "standard"];
}

const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
};

/**
 * Pick the next item by **maximum Fisher information** at the current ability
 * — the standard CAT rule — scaled by topic-coverage and unseen-Bloom bonuses
 * so the test still spreads across the syllabus. A deterministic "randomesque"
 * draw from the top few candidates keeps repeat attempts stable per learner
 * without every learner seeing the identical sequence.
 */
export function selectNextQuestion(
  cfg: AdaptiveConfig,
  pool: PracticeQuestion[],
  served: PracticeQuestion[],
  answers: AnswerMap,
  thetaUnit: number,
  seedKey = "",
): PracticeQuestion | null {
  const seen = new Set(served.map((q) => q.id));
  const candidates = pool.filter((q) => !seen.has(q.id));
  if (candidates.length === 0) return null;

  const theta = toLogit(thetaUnit);

  const topicCount = new Map<string, number>();
  const topicScore = new Map<string, { hit: number; total: number }>();
  served.forEach((q) => {
    topicCount.set(q.topicName, (topicCount.get(q.topicName) ?? 0) + 1);
    const cur = topicScore.get(q.topicName) ?? { hit: 0, total: 0 };
    cur.hit += answerScore(q, answers[q.id]);
    cur.total += 1;
    topicScore.set(q.topicName, cur);
  });
  const bloomSeen = new Set(served.map((q) => (q.bloomLevel ?? "").toLowerCase()));

  let weakestTopic: string | null = null;
  if (cfg.coverage === "weakest") {
    let worst = Infinity;
    topicScore.forEach((v, t) => {
      const acc = v.total ? v.hit / v.total : 1;
      if (acc < worst) {
        worst = acc;
        weakestTopic = t;
      }
    });
  }

  const scored = candidates.map((q) => {
    let value = itemInformation(theta, itemParams(q));
    if (cfg.coverage === "weakest" && weakestTopic) {
      value *= q.topicName === weakestTopic ? 1.35 : 1;
    } else {
      // Each time a topic has already been served, it loses a little pull.
      value *= 1 / (1 + (topicCount.get(q.topicName) ?? 0) * 0.35);
    }
    if (!bloomSeen.has((q.bloomLevel ?? "").toLowerCase())) value *= 1.12;
    return { q, value };
  });

  scored.sort((a, b) => b.value - a.value);
  // Randomesque exposure control: pick deterministically from the top 3.
  const top = scored.slice(0, Math.min(3, scored.length));
  const roll = hashStr(`${seedKey}:${served.length}`);
  return top[Math.min(top.length - 1, Math.floor(roll * top.length))].q;
}

export type AdaptiveTopicMastery = {
  topic: string;
  mastery: number;
  served: number;
  hit: number;
};

export type AdaptiveReport = {
  /** IRT mastery on 0–100. */
  mastery: number;
  /** Confidence-interval bounds on the same 0–100 scale. */
  masteryLow: number;
  masteryHigh: number;
  band: "strong" | "developing" | "needs-work";
  confidence: number;
  /** Standard error on the logit scale. */
  se: number;
  /** Raw Elo mastery, kept for comparison with the IRT figure. */
  eloMastery: number;
  path: { label: string; difficulty: number; correct: boolean; theta: number }[];
  /** How the estimate and its error band tightened question by question. */
  infoCurve: { index: number; mastery: number; se: number; information: number }[];
  topics: AdaptiveTopicMastery[];
};

/** Expected-score entries for item calibration after an attempt. */
export function calibrationEntries(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): { id: string; score: number; expected: number }[] {
  const { logit } = estimateAbility(cfg, served, answers);
  return served
    .filter((q) => (answers[q.id] ?? []).length > 0)
    .map((q) => ({
      id: q.id,
      score: answerScore(q, answers[q.id]),
      expected: probability3PL(logit, itemParams(q)),
    }));
}

/** Full adaptive summary for the results screen. */
export function masteryReport(
  cfg: AdaptiveConfig,
  served: PracticeQuestion[],
  answers: AnswerMap,
): AdaptiveReport {
  const final = estimateAbility(cfg, served, answers);

  // Difficulty path is the lived experience: how the ladder moved answer by
  // answer. That is the Elo view, and it is what the bars show.
  let elo = startingAbility(cfg);
  const path: AdaptiveReport["path"] = [];
  const infoCurve: AdaptiveReport["infoCurve"] = [];
  served.forEach((q, i) => {
    const s = answerScore(q, answers[q.id]);
    elo = updateAbility(elo, q, answers[q.id], i);
    path.push({
      label: `Q${i + 1}`,
      difficulty: itemDifficulty(q),
      correct: s >= 0.999,
      theta: elo,
    });
    const upto = estimateAbility(cfg, served.slice(0, i + 1), answers);
    infoCurve.push({
      index: i + 1,
      mastery: Math.round(upto.unit * 100),
      se: upto.se,
      information: upto.se > 0 ? 1 / (upto.se * upto.se) : 0,
    });
  });

  // Per-topic mastery: IRT when a topic has enough items, Elo otherwise.
  const byTopic = new Map<string, PracticeQuestion[]>();
  served.forEach((q) => {
    byTopic.set(q.topicName, [...(byTopic.get(q.topicName) ?? []), q]);
  });
  const topics: AdaptiveTopicMastery[] = [...byTopic.entries()].map(
    ([topic, items]) => {
      const responses = irtResponses(items, answers);
      const eloUnit = eloAbility(cfg, items, answers);
      const unit =
        responses.length >= 3
          ? toUnit(estimateTheta(responses, toLogit(eloUnit)))
          : eloUnit;
      return {
        topic,
        mastery: Math.round(unit * 100),
        served: items.length,
        hit: items.filter((q) => answerScore(q, answers[q.id]) >= 0.999).length,
      };
    },
  );

  const mastery = Math.round(final.unit * 100);
  // 68% band (±1 SE) expressed on the 0–100 mastery scale.
  const halfWidth = Math.round(clamp(final.se, 0, 3) * (100 / 6));
  return {
    mastery,
    masteryLow: clamp(mastery - halfWidth, 0, 100),
    masteryHigh: clamp(mastery + halfWidth, 0, 100),
    band: mastery >= 70 ? "strong" : mastery >= 45 ? "developing" : "needs-work",
    confidence: Math.round(clamp(1 - final.se / 1.2, 0, 1) * 100),
    se: final.se,
    eloMastery: Math.round(final.eloUnit * 100),
    path,
    infoCurve,
    topics: topics.sort((a, b) => a.mastery - b.mastery),
  };
}
