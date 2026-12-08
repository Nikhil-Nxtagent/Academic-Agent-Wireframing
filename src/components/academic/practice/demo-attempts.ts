/**
 * Seeds a believable attempt history for practice cards that the demo data
 * already marks as "attempted". Without this, those cards link to a report
 * that has nothing behind it. Real attempts always win: seeding only runs for
 * a practice set that has no stored attempts, and only once.
 */
import {
  attemptKey,
  loadAttempts,
  saveAttemptList,
  type AnswerMap,
  type PracticeAttempt,
} from "./attempt-store";
import { buildPracticeSession } from "./practice-engine";
import type { PracticeQuestion, PracticeSession } from "./practice-types";
import type { AcademicSubjectDetail } from "@/components/academic/subject-detail";
import type { AcademicOverrideSubject } from "@/data/academic-bridge";

const SEED_KEY = "academic.practice.demoSeeded.v1";
const DAY = 86_400_000;

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function seededList(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SEED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function markSeeded(keys: string[]) {
  try {
    window.localStorage.setItem(SEED_KEY, JSON.stringify(keys));
  } catch {
    /* storage unavailable */
  }
}

/** Builds one graded attempt whose score lands close to `target` (0-100). */
function buildAttempt(
  session: PracticeSession,
  questions: PracticeQuestion[],
  target: number,
  attemptNo: number,
  submittedAt: number,
  rand: () => number,
): PracticeAttempt {
  const possible = questions.reduce((n, q) => n + q.marks, 0);
  const wanted = (target / 100) * possible;

  const answers: AnswerMap = {};
  let earned = 0;
  let correct = 0;
  let incorrect = 0;
  let skipped = 0;

  for (const q of questions) {
    const takeCorrect = earned + q.marks / 2 <= wanted;
    if (takeCorrect) {
      answers[q.id] = [...q.correctIndexes];
      earned += q.marks;
      correct++;
      continue;
    }
    // Earlier attempts leave a couple of questions untouched.
    if (rand() < (attemptNo === 1 ? 0.28 : 0.12)) {
      skipped++;
      continue;
    }
    const wrong = q.options
      .map((_, i) => i)
      .filter((i) => !q.correctIndexes.includes(i));
    if (wrong.length === 0) {
      skipped++;
      continue;
    }
    answers[q.id] = [wrong[Math.floor(rand() * wrong.length) % wrong.length]];
    incorrect++;
  }

  const perQuestion = 35 + Math.floor(rand() * 40);

  return {
    key: attemptKey(session.subjectId, session.practiceId),
    attemptId: `${attemptKey(session.subjectId, session.practiceId)}::demo-${attemptNo}`,
    subjectId: session.subjectId,
    practiceId: session.practiceId,
    title: session.title,
    chapterName: session.chapterName,
    topicName: session.topicName,
    subjectName: session.subjectName,
    subjectCode: session.subjectCode,
    sourceLabel: session.sourceLabel,
    submittedAt,
    seconds: questions.length * perQuestion,
    score: possible > 0 ? Math.round((earned / possible) * 100) : 0,
    correct,
    incorrect,
    skipped,
    total: questions.length,
    answers,
    questions,
    attemptNo,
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
}

/**
 * Creates the demo attempt history for every practice card in a subject that
 * is marked as attempted. Safe to call on every render pass — it no-ops once
 * a set has been seeded or has real attempts.
 */
export function ensureDemoAttempts(
  detail: AcademicSubjectDetail,
  override: AcademicOverrideSubject | null,
): void {
  if (typeof window === "undefined") return;
  const done = new Set(seededList());
  let changed = false;

  for (const item of detail.practiceItems) {
    if (!item.attemptedAt) continue;
    const key = attemptKey(detail.subject.id, item.id);
    if (done.has(key)) continue;
    done.add(key);
    changed = true;
    if (loadAttempts(key).length > 0) continue;

    const session = buildPracticeSession(detail, item.id, override);
    if (!session || session.questions.length === 0) continue;

    const rand = seeded(hashStr(key));
    const count = 2 + Math.floor(rand() * 3); // 2..4 attempts
    const finalScore = item.lastScore > 0 ? item.lastScore : 62;
    const questions = session.adaptive
      ? session.questions.slice(0, session.adaptive.length)
      : session.questions;

    const list: PracticeAttempt[] = [];
    for (let i = 0; i < count; i++) {
      const step = (count - 1 - i) * (7 + Math.floor(rand() * 7));
      const jitter = i === count - 1 ? 0 : Math.round((rand() - 0.5) * 6);
      const target = Math.max(18, Math.min(100, finalScore - step + jitter));
      const daysAgo = (count - i) * (3 + Math.floor(rand() * 5));
      const submittedAt =
        Date.now() - daysAgo * DAY - Math.floor(rand() * 8) * 3_600_000;
      list.push(
        buildAttempt(session, questions, target, i + 1, submittedAt, rand),
      );
    }
    saveAttemptList(key, list);
  }

  if (changed) markSeeded([...done]);
}
