import { scoreOptions } from "@/lib/ops/set-rules";
/**
 * Local persistence for practice attempts. There is no backend yet, so both
 * the in-progress answers (survive a refresh) and the completed attempts
 * (power the results screen) live in localStorage.
 */
import type { PracticeQuestion, PracticeSession } from "./practice-types";
import { correctIndexesOf } from "./practice-types";
import type { AdaptiveConfig } from "./adaptive-engine";

const PROGRESS_KEY = "academic.practice.progress.v1";
const ATTEMPTS_KEY = "academic.practice.attempts.v1";

export type AnswerMap = Record<string, number[]>;

export type PracticeProgress = {
  key: string;
  startedAt: number;
  answers: AnswerMap;
  flagged: string[];
  index: number;
  /** Adaptive attempts persist the exact sequence of served question ids. */
  servedIds?: string[];
};

export type PracticeAttempt = {
  key: string;
  attemptId: string;
  subjectId: string;
  practiceId: string;
  title: string;
  chapterName: string;
  topicName: string;
  subjectName: string;
  subjectCode: string;
  sourceLabel: string;
  submittedAt: number;
  seconds: number;
  score: number;
  correct: number;
  incorrect: number;
  skipped: number;
  total: number;
  answers: AnswerMap;
  questions: PracticeQuestion[];
  attemptNo: number;
  /** Set when the attempt was served by the adaptive engine. */
  adaptive?: AdaptiveConfig;
};

export const attemptKey = (subjectId: string, practiceId: string) =>
  `${subjectId}::${practiceId}`;

function read<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — attempts simply do not persist */
  }
}

export function loadProgress(key: string): PracticeProgress | null {
  return read<PracticeProgress>(PROGRESS_KEY)[key] ?? null;
}

export function saveProgress(p: PracticeProgress) {
  const all = read<PracticeProgress>(PROGRESS_KEY);
  all[p.key] = p;
  write(PROGRESS_KEY, all);
}

export function clearProgress(key: string) {
  const all = read<PracticeProgress>(PROGRESS_KEY);
  delete all[key];
  write(PROGRESS_KEY, all);
}

export function loadAttempts(key: string): PracticeAttempt[] {
  const all = read<PracticeAttempt[]>(ATTEMPTS_KEY);
  return all[key] ?? [];
}

/** Replaces the stored attempt list for a practice set (used by demo seeding). */
export function saveAttemptList(key: string, list: PracticeAttempt[]) {
  const all = read<PracticeAttempt[]>(ATTEMPTS_KEY);
  all[key] = list.slice(-10);
  write(ATTEMPTS_KEY, all);
}

export function latestAttempt(key: string): PracticeAttempt | null {
  const list = loadAttempts(key);
  return list.length ? list[list.length - 1] : null;
}

export function isCorrect(q: PracticeQuestion, given: number[] | undefined) {
  if (!given || given.length === 0) return false;
  const a = [...given].sort().join(",");
  const b = [...correctIndexesOf(q)].sort().join(",");
  return a === b;
}

export function gradeAttempt(
  session: PracticeSession,
  answers: AnswerMap,
  seconds: number,
): PracticeAttempt {
  const key = attemptKey(session.subjectId, session.practiceId);
  const previous = loadAttempts(key);
  let correct = 0;
  let skipped = 0;
  let earned = 0;
  let possible = 0;
  for (const q of session.questions) {
    possible += q.marks;
    const given = answers[q.id];
    if (!given || given.length === 0) {
      skipped++;
      continue;
    }
    // Practice: wrong = 0; MCQ (multiple) follows the question's marking (full / partial).
    const s = scoreOptions({ picked: given, correct: correctIndexesOf(q), marks: q.marks, marking: q.marking });
    earned += s.earned;
    if (s.state === "correct") correct++;
  }
  const total = session.questions.length;
  const attempt: PracticeAttempt = {
    key,
    attemptId: `${key}::${Date.now()}`,
    subjectId: session.subjectId,
    practiceId: session.practiceId,
    title: session.title,
    chapterName: session.chapterName,
    topicName: session.topicName,
    subjectName: session.subjectName,
    subjectCode: session.subjectCode,
    sourceLabel: session.sourceLabel,
    submittedAt: Date.now(),
    seconds,
    score: possible > 0 ? Math.round((earned / possible) * 100) : 0,
    correct,
    incorrect: total - correct - skipped,
    skipped,
    total,
    answers,
    questions: session.questions,
    attemptNo: previous.length + 1,
    ...(session.adaptive
      ? {
          adaptive: {
            start: session.adaptive.start,
            length: session.adaptive.length,
            minQuestions: session.adaptive.minQuestions,
            earlyStop: session.adaptive.earlyStop,
            coverage: session.adaptive.coverage,
            precision: session.adaptive.precision ?? "standard",
          },
        }
      : {}),
  };
  const all = read<PracticeAttempt[]>(ATTEMPTS_KEY);
  all[key] = [...previous, attempt].slice(-10);
  write(ATTEMPTS_KEY, all);
  clearProgress(key);
  return attempt;
}
