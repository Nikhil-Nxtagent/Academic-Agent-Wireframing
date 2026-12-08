/**
 * Deterministic rubric grading for written, code and spoken answers.
 *
 * No LLM is involved: the same answer always earns the same score, which keeps
 * the demo reproducible and the report explainable. Three signals are combined:
 *   coverage  — how many rubric points the answer visibly addresses
 *   depth     — length against the expected band
 *   structure — sentences / paragraphs (or code shape for code answers)
 */
import type { AssessmentQuestion } from "./assessment-types";

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "have",
  "each", "when", "what", "which", "their", "there", "about", "would", "could",
  "should", "these", "those", "than", "then", "they", "will", "must", "also",
  "such", "some", "more", "most", "over", "onto", "using", "used", "make",
]);

export type RubricPointResult = { point: string; hit: boolean };

export type RubricResult = {
  /** 0–1 score used for marks and for the adaptive engine. */
  score: number;
  words: number;
  coverage: RubricPointResult[];
  coverageScore: number;
  depthScore: number;
  structureScore: number;
  notes: string[];
};

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

function keywords(point: string): string[] {
  return words(point.toLowerCase().replace(/[^a-z0-9\s+*/_-]/g, " "))
    .filter((w) => w.length > 3 && !STOP.has(w))
    .slice(0, 6);
}

function covers(answer: string, point: string): boolean {
  const keys = keywords(point);
  if (keys.length === 0) return false;
  const hay = answer.toLowerCase();
  const hits = keys.filter((k) => hay.includes(k.slice(0, Math.max(4, k.length - 2)))).length;
  return hits >= Math.min(2, keys.length);
}

export function gradeWritten(
  q: AssessmentQuestion,
  raw: string | undefined,
): RubricResult {
  const answer = (raw ?? "").trim();
  const w = words(answer).length;
  const points = q.rubricPoints?.length
    ? q.rubricPoints
    : fallbackPoints(q);

  if (!answer) {
    return {
      score: 0,
      words: 0,
      coverage: points.map((p) => ({ point: p, hit: false })),
      coverageScore: 0,
      depthScore: 0,
      structureScore: 0,
      notes: ["No answer was submitted for this question."],
    };
  }

  const coverage = points.map((p) => ({ point: p, hit: covers(answer, p) }));
  const hits = coverage.filter((c) => c.hit).length;
  const coverageScore = points.length ? hits / points.length : 0.5;

  // Depth: expected length band per format.
  const band =
    q.answerFormat === "essay"
      ? { min: q.wordLimit?.min ?? 400, max: q.wordLimit?.max ?? 500 }
      : q.answerFormat === "voice"
        ? { min: 60, max: 220 }
        : q.answerFormat === "code"
          ? { min: 25, max: 200 }
          : { min: 15, max: 90 };
  const depthScore =
    w >= band.min
      ? 1
      : w >= band.min * 0.6
        ? 0.75
        : w >= band.min * 0.3
          ? 0.45
          : 0.2;

  // Structure: sentences / paragraphs, or code-shape for code answers.
  let structureScore: number;
  const notes: string[] = [];
  if (q.answerFormat === "code") {
    const lines = answer.split("\n").filter((l) => l.trim()).length;
    const hasBlock = /[{};()]|:\s*$/m.test(answer);
    const hasName = /\b(function|def|class|select|const|let|var|return|for|while)\b/i.test(answer);
    structureScore = (lines >= 3 ? 0.4 : 0.2) + (hasBlock ? 0.3 : 0) + (hasName ? 0.3 : 0);
    if (lines < 3) notes.push("Solution is very short — show the full working code.");
  } else {
    const sentences = answer.split(/[.!?]+\s/).filter((s) => s.trim().length > 12).length;
    const paras = answer.split(/\n\s*\n/).filter((p) => p.trim()).length;
    structureScore = Math.min(1, sentences / 5) * 0.6 + Math.min(1, paras / 2) * 0.4;
    if (sentences < 3) notes.push("Build the answer out into full sentences that explain your reasoning.");
  }

  if (hits < points.length) {
    const missed = coverage.filter((c) => !c.hit).map((c) => c.point);
    notes.push(`Not covered: ${missed.slice(0, 3).join("; ")}`);
  } else {
    notes.push("Every rubric point was addressed — strong coverage.");
  }
  if (q.answerFormat === "essay" && q.wordLimit && w < q.wordLimit.min) {
    notes.push(`This essay is ${w} words; the band is ${q.wordLimit.min}–${q.wordLimit.max}.`);
  }

  const score = clamp01(coverageScore * 0.6 + depthScore * 0.25 + structureScore * 0.15);
  return { score, words: w, coverage, coverageScore, depthScore, structureScore, notes };
}

function fallbackPoints(q: AssessmentQuestion): string[] {
  const base = q.modelAnswer || q.explanation || q.stem;
  return base
    .split(/[.;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 4)
    .slice(0, 4);
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
