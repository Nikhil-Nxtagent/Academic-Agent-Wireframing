import { scoreOptions } from "@/lib/ops/set-rules";
/**
 * Local persistence for assessment attempts (no backend yet): in-progress
 * answers survive a refresh, submitted attempts power the results screen.
 */
import type { AdaptiveConfig } from "../practice/adaptive-engine";
import { isCorrect } from "../practice/attempt-store";
import { correctIndexesOf } from "../practice/practice-types";
import type {
  AssessmentQuestion,
  AssessmentSession,
  ResponseMap,
} from "./assessment-types";
import { gradeWritten, type RubricResult } from "./rubric-grader";
import {
  integrityScore,
  simulateCameraEvents,
  type ProctorEvent,
} from "./proctoring";

const PROGRESS_KEY = "academic.assessment.progress.v1";
const ATTEMPTS_KEY = "academic.assessment.attempts.v1";

export type AssessmentProgress = {
  key: string;
  startedAt: number;
  responses: ResponseMap;
  flagged: string[];
  index: number;
  servedIds?: string[];
  events?: ProctorEvent[];
  /** The paper made for this attempt: saved once, shown again on resume. */
  paper?: AssessmentQuestion[];
};

export type QuestionOutcome = {
  questionId: string;
  earned: number;
  possible: number;
  correct: boolean;
  rubric?: RubricResult;
};

export type AssessmentAttempt = {
  key: string;
  attemptId: string;
  subjectId: string;
  assessmentId: string;
  title: string;
  chapterName: string;
  subjectName: string;
  subjectCode: string;
  sourceLabel: string;
  submittedAt: number;
  seconds: number;
  score: number;
  passMark: number;
  objective: { earned: number; possible: number };
  written: { earned: number; possible: number };
  correct: number;
  incorrect: number;
  skipped: number;
  total: number;
  responses: ResponseMap;
  questions: AssessmentQuestion[];
  outcomes: Record<string, QuestionOutcome>;
  attemptNo: number;
  adaptive?: AdaptiveConfig;
  viva?: boolean;
  proctoring: {
    enabled: boolean;
    integrity: number;
    events: ProctorEvent[];
  };
};

export const assessmentKey = (subjectId: string, assessmentId: string) =>
  `${subjectId}::${assessmentId}`;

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
    /* storage unavailable */
  }
}

/** All unfinished assessments in the existing local demo attempt store (across subject keys). */
export function assessmentsInProgress(): Set<string> {
  return new Set(Object.keys(read<AssessmentProgress>(PROGRESS_KEY)).map((key) => key.split("::").at(-1) ?? "").filter(Boolean));
}

export function loadAssessmentProgress(key: string): AssessmentProgress | null {
  return read<AssessmentProgress>(PROGRESS_KEY)[key] ?? null;
}

export function saveAssessmentProgress(p: AssessmentProgress) {
  const all = read<AssessmentProgress>(PROGRESS_KEY);
  all[p.key] = p;
  write(PROGRESS_KEY, all);
}

export function clearAssessmentProgress(key: string) {
  const all = read<AssessmentProgress>(PROGRESS_KEY);
  delete all[key];
  write(PROGRESS_KEY, all);
}

export function loadAssessmentAttempts(key: string): AssessmentAttempt[] {
  return read<AssessmentAttempt[]>(ATTEMPTS_KEY)[key] ?? [];
}

export function saveAssessmentAttemptList(key: string, list: AssessmentAttempt[]) {
  const all = read<AssessmentAttempt[]>(ATTEMPTS_KEY);
  all[key] = list.slice(-10);
  write(ATTEMPTS_KEY, all);
}

export function latestAssessmentAttempt(key: string): AssessmentAttempt | null {
  const list = loadAssessmentAttempts(key);
  return list.length ? list[list.length - 1] : null;
}

/** Answered = an option picked, or non-empty text / transcript. */
export function hasResponse(
  q: AssessmentQuestion,
  responses: ResponseMap,
): boolean {
  const r = responses[q.id];
  if (!r) return false;
  if (q.answerFormat === "options") return (r.options?.length ?? 0) > 0;
  if (q.answerFormat === "voice") return !!(r.transcript?.trim() || r.audioUrl);
  return !!r.text?.trim();
}

/** Answers reshaped for the adaptive engine (written answers pass/fail on rubric). */
export function toAdaptiveAnswers(
  questions: AssessmentQuestion[],
  responses: ResponseMap,
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const q of questions) {
    const r = responses[q.id];
    if (!r) continue;
    if (q.answerFormat === "options") {
      if (r.options?.length) out[q.id] = r.options;
      continue;
    }
    const text = q.answerFormat === "voice" ? (r.transcript ?? r.text ?? "") : (r.text ?? "");
    if (!text.trim()) continue;
    const { score } = gradeWritten(q, text);
    out[q.id] = score >= 0.5 ? [...q.correctIndexes] : [-1];
  }
  return out;
}

export function gradeAssessmentAttempt(args: {
  session: AssessmentSession;
  questions: AssessmentQuestion[];
  responses: ResponseMap;
  seconds: number;
  attemptNo: number;
  liveEvents: ProctorEvent[];
}): AssessmentAttempt {
  const { session, questions, responses, seconds, attemptNo, liveEvents } = args;
  const attemptId = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const outcomes: Record<string, QuestionOutcome> = {};
  let correct = 0;
  let incorrect = 0;
  let skipped = 0;
  const objective = { earned: 0, possible: 0 };
  const written = { earned: 0, possible: 0 };

  for (const q of questions) {
    const bucket = q.answerFormat === "options" ? objective : written;
    bucket.possible += q.marks;
    const answered = hasResponse(q, responses);
    if (!answered) {
      skipped++;
      outcomes[q.id] = { questionId: q.id, earned: 0, possible: q.marks, correct: false };
      continue;
    }
    if (q.answerFormat === "options") {
      // Any wrong option subtracts the negative marking; partly correct follows the paper's marking.
      const s = scoreOptions({
        picked: responses[q.id]?.options,
        correct: correctIndexesOf(q),
        marks: q.marks,
        marking: q.marking,
        negative: session.negativeMarking || 0,
      });
      const ok = s.state === "correct";
      const earned = s.earned;
      objective.earned += earned;
      if (ok) correct++;
      else incorrect++;
      outcomes[q.id] = { questionId: q.id, earned, possible: q.marks, correct: ok };
    } else {
      const r = responses[q.id];
      const text = q.answerFormat === "voice" ? (r.transcript ?? r.text ?? "") : (r.text ?? "");
      const rubric = gradeWritten(q, text);
      const earned = Math.round(rubric.score * q.marks * 100) / 100;
      written.earned += earned;
      if (rubric.score >= 0.5) correct++;
      else incorrect++;
      outcomes[q.id] = {
        questionId: q.id,
        earned,
        possible: q.marks,
        correct: rubric.score >= 0.5,
        rubric,
      };
    }
  }

  const possible = objective.possible + written.possible;
  const earned = Math.max(0, objective.earned + written.earned);
  const score = possible ? Math.round((earned / possible) * 100) : 0;

  const events = session.proctoring.camera || session.proctoring.microphone
    ? [...liveEvents, ...simulateCameraEvents(attemptId, seconds, session.proctoring.camera)].sort(
        (a, b) => a.atSeconds - b.atSeconds,
      )
    : [...liveEvents];

  return {
    key: assessmentKey(session.subjectId, session.assessmentId),
    attemptId,
    subjectId: session.subjectId,
    assessmentId: session.assessmentId,
    title: session.title,
    chapterName: session.chapterName,
    subjectName: session.subjectName,
    subjectCode: session.subjectCode,
    sourceLabel: session.sourceLabel,
    submittedAt: Date.now(),
    seconds,
    score,
    passMark: session.passMark,
    objective: { earned: Math.max(0, Math.round(objective.earned * 100) / 100), possible: objective.possible },
    written: { earned: Math.round(written.earned * 100) / 100, possible: written.possible },
    correct,
    incorrect,
    skipped,
    total: questions.length,
    responses,
    questions,
    outcomes,
    attemptNo,
    adaptive: session.adaptive
      ? {
          start: session.adaptive.start,
          length: session.adaptive.length,
          minQuestions: session.adaptive.minQuestions,
          earlyStop: session.adaptive.earlyStop,
          coverage: session.adaptive.coverage,
          precision: session.adaptive.precision,
        }
      : undefined,
    viva: !!session.viva,
    proctoring: {
      enabled: session.proctoring.camera || session.proctoring.microphone,
      integrity: integrityScore(events),
      events,
    },
  };
}

export function appendAssessmentAttempt(attempt: AssessmentAttempt) {
  const list = loadAssessmentAttempts(attempt.key);
  saveAssessmentAttemptList(attempt.key, [...list, attempt]);
}
