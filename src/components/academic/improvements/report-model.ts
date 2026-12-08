/**
 * Unified report model for the "Area of Improvements" tabs.
 *
 * Two data sources are merged:
 *  1. Real attempts the student took in the app (localStorage attempt stores) —
 *     these carry true timestamps, timings and attempt numbers.
 *  2. Generated practice / assessment items from the subject detail model, used
 *     as a fallback for anything without a stored attempt. Those only say
 *     "Recently", so a deterministic synthetic date is derived from the id so
 *     that "latest first" ordering is stable across renders.
 */
import { currentAcademicTerm } from "../mock-data";
import {
  getAcademicSubjectDetail,
  type AcademicSubjectDetail,
} from "../subject-detail";
import { isCorrect, type PracticeAttempt } from "../practice/attempt-store";
import type { AssessmentAttempt } from "../assessment/assessment-attempt-store";

export type Mode = "assessments" | "practice";
export type ReportKind = "Assessment" | "Viva voce" | "Practice";

export type ReportItem = {
  id: string;
  kind: ReportKind;
  mode: Mode;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  chapterId: string;
  chapterName: string;
  topicId?: string;
  topicName?: string;
  title: string;
  score: number;
  /** ms epoch — real when the attempt is stored, synthetic otherwise. */
  timestamp: number;
  attemptNo: number;
  attemptCount: number;
  /** Score change vs the previous attempt of the same test, when there is one. */
  delta: number | null;
  correct: number | null;
  total: number | null;
  seconds: number | null;
  questionCount: number;
  difficulty?: string;
  durationMin?: number;
  adaptive: boolean;
  weakTopic?: string;
  real: boolean;
  params: Record<string, string>;
  /** Earlier attempts of the same test, oldest first (excludes this one). */
  history: { attemptNo: number; score: number; timestamp: number }[];
};

const PRACTICE_ATTEMPTS_KEY = "academic.practice.attempts.v1";
const ASSESSMENT_ATTEMPTS_KEY = "academic.assessment.attempts.v1";

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Stable pseudo-date within the last ~90 days for seeded (non-real) items. */
function syntheticDate(id: string): number {
  const h = hashStr(id);
  const daysAgo = 1 + (h % 88);
  const minutes = (h >> 7) % (60 * 10);
  const base = new Date();
  base.setHours(9, 0, 0, 0);
  return base.getTime() - daysAgo * 86400000 + minutes * 60000;
}

/**
 * Deterministic multi-attempt history for seeded items, so the demo shows what
 * a repeated test looks like (improving and declining trajectories).
 */
function syntheticHistory(id: string, score: number, latest: number) {
  const h = hashStr(`${id}::attempts`);
  const count = h % 5 === 0 ? 3 : h % 3 === 0 ? 2 : 1;
  if (count === 1) return { history: [], attemptNo: 1, attemptCount: 1, delta: null as number | null };
  const declining = h % 7 === 0;
  const step = 6 + (h % 10);
  const history: { attemptNo: number; score: number; timestamp: number }[] = [];
  for (let k = count - 1; k >= 1; k--) {
    const prev = declining
      ? Math.min(98, score + step * k)
      : Math.max(8, score - step * k);
    history.push({
      attemptNo: count - k,
      score: prev,
      timestamp: latest - k * (5 + (h % 9)) * 86400000,
    });
  }
  const last = history[history.length - 1];
  return {
    history,
    attemptNo: count,
    attemptCount: count,
    delta: score - last.score,
  };
}

export function collectDetails(): AcademicSubjectDetail[] {
  return currentAcademicTerm.subjects
    .map((s) => getAcademicSubjectDetail(s.id))
    .filter((d): d is AcademicSubjectDetail => d !== null);
}

function readMap<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function weakestPracticeTopic(a: PracticeAttempt): string | undefined {
  const agg = new Map<string, { ok: number; n: number }>();
  for (const q of a.questions) {
    const t = q.topicName || a.topicName;
    if (!t) continue;
    const cur = agg.get(t) ?? { ok: 0, n: 0 };
    cur.n += 1;
    if (isCorrect(q, a.answers[q.id])) cur.ok += 1;
    agg.set(t, cur);
  }
  let worst: { t: string; pct: number } | null = null;
  for (const [t, v] of agg) {
    const pct = v.n ? (v.ok / v.n) * 100 : 100;
    if (!worst || pct < worst.pct) worst = { t, pct };
  }
  return worst && worst.pct < 70 ? worst.t : undefined;
}

function fromPracticeAttempts(list: PracticeAttempt[]): ReportItem[] {
  const sorted = [...list].sort((a, b) => a.submittedAt - b.submittedAt);
  const history = sorted.slice(0, -1).map((a, i) => ({
    attemptNo: a.attemptNo ?? i + 1,
    score: Math.round(a.score),
    timestamp: a.submittedAt,
  }));
  return sorted.slice(-1).map((a) => {
    const i = sorted.length - 1;
    return {
    id: `${a.subjectId}::${a.practiceId}`,
    kind: "Practice" as const,
    mode: "practice" as const,
    subjectId: a.subjectId,
    subjectName: a.subjectName,
    subjectCode: a.subjectCode,
    chapterId: a.chapterName,
    chapterName: a.chapterName,
    topicName: a.topicName,
    title: a.title,
    score: Math.round(a.score),
    timestamp: a.submittedAt,
    attemptNo: a.attemptNo ?? i + 1,
    attemptCount: sorted.length,
    delta: i > 0 ? Math.round(a.score) - Math.round(sorted[i - 1].score) : null,
    correct: a.correct,
    total: a.total,
    seconds: a.seconds,
    questionCount: a.total,
    difficulty: a.sourceLabel,
    adaptive: Boolean(a.adaptive),
    weakTopic: weakestPracticeTopic(a),
    real: true,
    history,
    params: { subjectId: a.subjectId, practiceId: a.practiceId },
    };
  });
}

function fromAssessmentAttempts(list: AssessmentAttempt[]): ReportItem[] {
  const sorted = [...list].sort((a, b) => a.submittedAt - b.submittedAt);
  const history = sorted.slice(0, -1).map((a, i) => ({
    attemptNo: a.attemptNo ?? i + 1,
    score: Math.round(a.score),
    timestamp: a.submittedAt,
  }));
  return sorted.slice(-1).map((a) => {
    const i = sorted.length - 1;
    return {
    id: `${a.subjectId}::${a.assessmentId}`,
    kind: (a.viva ? "Viva voce" : "Assessment") as ReportKind,
    mode: "assessments" as const,
    subjectId: a.subjectId,
    subjectName: a.subjectName,
    subjectCode: a.subjectCode,
    chapterId: a.chapterName,
    chapterName: a.chapterName,
    title: a.title,
    score: Math.round(a.score),
    timestamp: a.submittedAt,
    attemptNo: a.attemptNo ?? i + 1,
    attemptCount: sorted.length,
    delta: i > 0 ? Math.round(a.score) - Math.round(sorted[i - 1].score) : null,
    correct: a.correct,
    total: a.total,
    seconds: a.seconds,
    questionCount: a.total,
    adaptive: Boolean(a.adaptive),
    real: true,
    history,
    params: { subjectId: a.subjectId, assessmentId: a.assessmentId },
    };
  });
}

/** Seeded items (no stored attempt) so the page is never empty in the demo. */
function seededReports(mode: Mode): ReportItem[] {
  const items: ReportItem[] = [];
  for (const d of collectDetails()) {
    if (mode === "assessments") {
      for (const a of d.assessmentItems) {
        if (!a.attemptedAt) continue;
        const ts = syntheticDate(a.id);
        const rep = syntheticHistory(a.id, Math.round(a.lastScore), ts);
        items.push({
          id: `${d.subject.id}::${a.id}`,
          kind: "Assessment",
          mode,
          subjectId: d.subject.id,
          subjectName: d.subject.name,
          subjectCode: d.subject.code,
          chapterId: a.chapterId,
          chapterName: a.chapterName,
          title: a.title,
          score: Math.round(a.lastScore),
          timestamp: ts,
          ...rep,
          correct: Math.round((a.lastScore / 100) * a.questionCount),
          total: a.questionCount,
          seconds: a.durationMin * 60,
          questionCount: a.questionCount,
          durationMin: a.durationMin,
          adaptive: false,
          real: false,
          params: { subjectId: d.subject.id, assessmentId: a.id },
        });
      }
    } else {
      for (const p of d.practiceItems) {
        if (!p.attemptedAt) continue;
        const ts = syntheticDate(p.id);
        const rep = syntheticHistory(p.id, Math.round(p.lastScore), ts);
        items.push({
          id: `${d.subject.id}::${p.id}`,
          kind: "Practice",
          mode,
          subjectId: d.subject.id,
          subjectName: d.subject.name,
          subjectCode: d.subject.code,
          chapterId: p.chapterId,
          chapterName: p.chapterName,
          topicId: p.topicId,
          topicName: p.topicName,
          title: `Practice set ${p.setIndex} — ${p.topicName}`,
          score: Math.round(p.lastScore),
          timestamp: ts,
          ...rep,
          correct: Math.round((p.lastScore / 100) * p.questionCount),
          total: p.questionCount,
          seconds: null,
          questionCount: p.questionCount,
          difficulty: p.difficulty,
          adaptive: false,
          real: false,
          params: { subjectId: d.subject.id, practiceId: p.id },
        });
      }
    }
  }
  return items;
}

/**
 * Every report for a tab, newest first. Real attempts replace the seeded entry
 * for the same test; repeat attempts each get their own card.
 */
export function buildReports(mode: Mode, includeStored: boolean): ReportItem[] {
  const real: ReportItem[] = [];
  if (includeStored) {
    if (mode === "practice") {
      const map = readMap<PracticeAttempt[]>(PRACTICE_ATTEMPTS_KEY);
      for (const list of Object.values(map)) {
        if (Array.isArray(list) && list.length) real.push(...fromPracticeAttempts(list));
      }
    } else {
      const map = readMap<AssessmentAttempt[]>(ASSESSMENT_ATTEMPTS_KEY);
      for (const list of Object.values(map)) {
        if (Array.isArray(list) && list.length) real.push(...fromAssessmentAttempts(list));
      }
    }
  }

  const realIds = new Set(real.map((r) => r.id));
  const merged = [...real, ...seededReports(mode).filter((s) => !realIds.has(s.id))];
  return merged.sort((a, b) => b.timestamp - a.timestamp);
}

export function relativeDay(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? "" : "s"} ago`;
  return `${Math.floor(days / 30)} month${days < 60 ? "" : "s"} ago`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
