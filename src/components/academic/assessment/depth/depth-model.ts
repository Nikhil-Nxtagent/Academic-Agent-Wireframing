/**
 * Turns the deterministic rubric result for a spoken answer into five named
 * dimensions a student (and an examiner) can actually talk about. Nothing here
 * calls a model — every number is derived from the rubric the grader already
 * produced, so a report reads identically every time it is opened.
 */
import type { RubricResult } from "../rubric-grader";

export type DepthComponentId =
  | "concept"
  | "terminology"
  | "reasoning"
  | "examples"
  | "communication";

export type DepthComponent = {
  id: DepthComponentId;
  label: string;
  /** 0..1 */
  value: number;
  /** Short, specific sentence explaining the score. */
  note: string;
  /** What to do next to lift this dimension. */
  advice: string;
};

export type DepthProfile = {
  components: DepthComponent[];
  /** 0..100 overall, weighted across the five dimensions. */
  overall: number;
  band: "strong" | "developing" | "weak";
};

const WEIGHTS: Record<DepthComponentId, number> = {
  concept: 0.3,
  terminology: 0.15,
  reasoning: 0.25,
  examples: 0.15,
  communication: 0.15,
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Fraction of rubric points that were hit. */
function hitRatio(rubric: RubricResult): number {
  if (!rubric.coverage.length) return rubric.coverageScore;
  const hit = rubric.coverage.filter((c) => c.hit).length;
  return hit / rubric.coverage.length;
}

/**
 * Rubric points that read as "give an example" style expectations, used to
 * separate illustration from raw concept accuracy.
 */
const EXAMPLE_WORDS = ["example", "illustrat", "instance", "analogy", "scenario", "case"];

function exampleScore(rubric: RubricResult): number {
  const rows = rubric.coverage.filter((c) =>
    EXAMPLE_WORDS.some((w) => c.point.toLowerCase().includes(w)),
  );
  if (rows.length === 0) {
    // No explicit example point — infer from length and depth instead.
    return clamp01(rubric.depthScore * 0.7 + Math.min(1, rubric.words / 140) * 0.3);
  }
  return rows.filter((c) => c.hit).length / rows.length;
}

/** Terminology proxy: how many rubric keywords surfaced, tempered by depth. */
function terminologyScore(rubric: RubricResult): number {
  return clamp01(hitRatio(rubric) * 0.65 + rubric.depthScore * 0.35);
}

function noteFor(id: DepthComponentId, v: number, rubric: RubricResult): string {
  const missed = rubric.coverage.filter((c) => !c.hit).length;
  switch (id) {
    case "concept":
      return v >= 0.75
        ? "The core idea came through accurately and in the right order."
        : v >= 0.45
          ? `The main idea was there, but ${missed} expected point${missed === 1 ? "" : "s"} went unsaid.`
          : "The central idea was only partly stated — several expected points were missing.";
    case "terminology":
      return v >= 0.75
        ? "Subject vocabulary was used precisely and in context."
        : v >= 0.45
          ? "Some correct terms appeared, but parts were described in everyday words."
          : "Very little subject vocabulary was used — the answer stayed informal.";
    case "reasoning":
      return v >= 0.75
        ? "The answer justified its claims rather than only listing them."
        : v >= 0.45
          ? "Claims were made, but the reasoning behind them was thin."
          : "The answer stated conclusions without explaining why they hold.";
    case "examples":
      return v >= 0.75
        ? "A concrete example anchored the explanation."
        : v >= 0.45
          ? "An example was hinted at, but not developed enough to land."
          : "No worked example was given, so the explanation stayed abstract.";
    case "communication":
      return v >= 0.75
        ? `Clear structure and a steady pace across roughly ${rubric.words} words.`
        : v >= 0.45
          ? "Understandable, but the answer wandered before reaching the point."
          : "The answer was hard to follow — it needs an opening claim and a close.";
  }
}

function adviceFor(id: DepthComponentId): string {
  switch (id) {
    case "concept":
      return "Re-read the lesson summary, then say the definition aloud in one sentence before adding detail.";
    case "terminology":
      return "Learn the five key terms for this topic and force yourself to use each one when you rehearse.";
    case "reasoning":
      return "After every claim you make, say the word 'because' and finish the sentence.";
    case "examples":
      return "Keep one worked example per topic ready, and state where it breaks down.";
    case "communication":
      return "Answer in three beats: the claim, the reason, the example. Then stop.";
  }
}

export function buildDepthProfile(rubric: RubricResult): DepthProfile {
  const raw: Record<DepthComponentId, number> = {
    concept: clamp01(rubric.coverageScore * 0.7 + hitRatio(rubric) * 0.3),
    terminology: terminologyScore(rubric),
    reasoning: clamp01(rubric.depthScore),
    examples: clamp01(exampleScore(rubric)),
    communication: clamp01(rubric.structureScore),
  };

  const components = (Object.keys(raw) as DepthComponentId[]).map((id) => ({
    id,
    label: LABELS[id],
    value: raw[id],
    note: noteFor(id, raw[id], rubric),
    advice: adviceFor(id),
  }));

  const overall = Math.round(
    components.reduce((sum, c) => sum + c.value * WEIGHTS[c.id], 0) * 100,
  );

  return {
    components,
    overall,
    band: overall >= 75 ? "strong" : overall >= 50 ? "developing" : "weak",
  };
}

export const LABELS: Record<DepthComponentId, string> = {
  concept: "Concept accuracy",
  terminology: "Terminology",
  reasoning: "Reasoning",
  examples: "Examples",
  communication: "Communication",
};
