/**
 * Seeds a believable completed Viva attempt for the "Foundations Viva —
 * Sample Report" demo card, so its View report link opens a fully populated
 * results page (rubric breakdown, transcripts, proctoring) without the
 * student having to sit the viva first. Real attempts always win: seeding
 * only runs once and never overwrites stored attempts.
 */
import type { AcademicOverrideSubject } from "@/data/academic-bridge";
import type { QuestionItem } from "@/data/mockStore";
import type { AcademicSubjectDetail } from "@/components/academic/subject-detail";
import type {
  AssessmentQuestion,
  AssessmentSession,
  ResponseMap,
} from "./assessment-types";
import { buildAssessmentSession } from "./assessment-engine";
import {
  appendAssessmentAttempt,
  assessmentKey,
  loadAssessmentAttempts,
  saveAssessmentAttemptList,
  type AssessmentAttempt,
  type QuestionOutcome,
} from "./assessment-attempt-store";
import { gradeWritten } from "./rubric-grader";
import { integrityScore, simulateCameraEvents } from "./proctoring";

const SEED_KEY = "academic.assessment.demoSeeded.v1";
const DAY = 86_400_000;

/** The configured Ops assessment this demo report belongs to. */
export const VIVA_DEMO_ASSESSMENT_ID = "ops_as_dbms_viva_report";

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

/** Deterministic RNG so a seeded report reads the same on every load. */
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

/** Voice mapping mirrors the viva branch of the engine's toAssessmentQuestion. */
function toVoiceQuestion(q: QuestionItem, topicName: string): AssessmentQuestion {
  return {
    id: q.id,
    stem: q.stem,
    media: q.media,
    options: [],
    correctIndexes: [0],
    multi: false,
    explanation: q.explanation,
    bloomLevel: q.bloomLevel,
    difficulty: q.difficulty,
    topicName,
    marks: q.marks || 1,
    answerFormat: "voice",
    maxRecordSeconds: q.maxRecordSeconds ?? 120,
    rubricPoints: q.rubricPoints,
    modelAnswer: q.answerText,
  };
}

/** Spoken-style demo transcripts, indexed against the picked question order. */
const DEMO_TRANSCRIPTS: string[] = [
  "So data is basically raw facts — numbers, readings, things with no context yet. Like the number 42 on its own, or a list of temperatures. Information is what you get when you process that data and give it meaning. A concrete example of data would be the raw marks of every student in CS307. And the information would be: the average marks in CS307 this term is 71 — that actually answers a question someone can act on. So really it is the context and the processing that turns raw data into information.",
  "Um, I think mainly because files have a lot of redundancy — the same data gets copied everywhere and it goes out of sync. A DBMS keeps it in one place with integrity constraints. Concurrency is another one — with plain files, two people editing at once corrupts things, and the DBMS handles that with controlled access. I am not fully sure about the judgement part, but for shared data a DBMS is safer, while a single throwaway file is probably fine without one.",
];

function topicNameFor(override: AcademicOverrideSubject, topicId?: string): string {
  return (
    override.chapters.flatMap((c) => c.topics).find((t) => t.id === topicId)?.name ??
    "Foundations"
  );
}

/**
 * Creates the demo Viva report attempt. Safe to call on every render — it
 * no-ops once seeded or once a real attempt exists. Returns true when it
 * wrote a new attempt (so the caller can re-render the attempted state).
 */
export function ensureVivaDemoAttempt(
  subjectId: string,
  override: AcademicOverrideSubject | null,
): boolean {
  if (typeof window === "undefined" || !override) return false;
  const assessment = override.assessments.find(
    (a) => a.id === VIVA_DEMO_ASSESSMENT_ID && a.published && a.viva,
  );
  if (!assessment) return false;

  const key = assessmentKey(subjectId, assessment.id);
  const done = new Set(seededList());
  if (done.has(key)) return false;
  if (loadAssessmentAttempts(key).length > 0) {
    markSeeded([...done, key]);
    return false;
  }

  const bank = override.assessmentQuestions.filter((q) => q.published && q.viva);
  const picked = (assessment.questionIds ?? [])
    .map((id) => bank.find((q) => q.id === id))
    .filter((q): q is QuestionItem => !!q);
  if (picked.length === 0) return false;

  const questions = picked.map((q) => toVoiceQuestion(q, topicNameFor(override, q.topicId)));

  const responses: ResponseMap = {};
  const outcomes: Record<string, QuestionOutcome> = {};
  let earned = 0;
  let possible = 0;
  let correct = 0;
  let incorrect = 0;

  questions.forEach((q, i) => {
    const transcript = DEMO_TRANSCRIPTS[i] ?? DEMO_TRANSCRIPTS[0];
    responses[q.id] = { transcript, seconds: 55 + i * 22 };
    const rubric = gradeWritten(q, transcript);
    const qEarned = Math.round(rubric.score * q.marks * 100) / 100;
    possible += q.marks;
    earned += qEarned;
    if (rubric.score >= 0.5) correct++;
    else incorrect++;
    outcomes[q.id] = {
      questionId: q.id,
      earned: qEarned,
      possible: q.marks,
      correct: rubric.score >= 0.5,
      rubric,
    };
  });

  const attemptId = `${key}::demo-1`;
  const seconds = questions.length * 140 + 90;
  const events = simulateCameraEvents(attemptId, seconds, true);
  const submittedAt = Date.now() - 2 * DAY;

  const attempt: AssessmentAttempt = {
    key,
    attemptId,
    subjectId,
    assessmentId: assessment.id,
    title: assessment.title,
    chapterName: "Foundations",
    subjectName: override.name,
    subjectCode: override.code,
    sourceLabel: "Viva voce assessment configured in Operations Admin",
    submittedAt,
    seconds,
    score: possible ? Math.round((earned / possible) * 100) : 0,
    passMark: assessment.passMark ?? 50,
    objective: { earned: 0, possible: 0 },
    written: { earned: Math.round(earned * 100) / 100, possible },
    correct,
    incorrect,
    skipped: 0,
    total: questions.length,
    responses,
    questions,
    outcomes,
    attemptNo: 1,
    viva: true,
    proctoring: {
      enabled: true,
      integrity: integrityScore(events),
      events,
    },
  };

  appendAssessmentAttempt(attempt);
  markSeeded([...done, key]);
  return true;
}

// ------------------------------------------------ generic demo assessments

const DEMO_WRITTEN_ANSWERS: string[] = [
  "A database management system keeps one authoritative copy of the data and enforces constraints on it, so the same fact is not duplicated across separate files that drift apart. It also mediates concurrent access, so two users updating the same record cannot leave the data half-written, and it provides recovery after a crash. For a small throwaway list a flat file is fine, but as soon as several people share and update the data the DBMS earns its cost.",
  "The main trade-off is between consistency and speed. Normalising the schema removes redundancy and keeps updates cheap and safe, but it spreads a single logical record across several tables, so reads need joins. Denormalising reverses that: reads get faster because the data is already together, but every update now has to touch several copies, and a missed copy silently corrupts the answer. In practice you normalise first and denormalise only the specific read paths that measurement shows are too slow.",
  "I would start by defining what the process must guarantee and then check each step against it. Where the requirement is correctness, I keep the strict path even if it is slower; where the requirement is only responsiveness, I can relax it and reconcile later. The important part is that the choice is explicit and written down, so nobody assumes a guarantee that the design never made.",
];

function pseudoCode(q: AssessmentQuestion): string {
  return (
    q.starterCode ??
    `function solve(rows) {\n  // group by key and aggregate\n  const out = new Map();\n  for (const r of rows) {\n    const cur = out.get(r.key) ?? 0;\n    out.set(r.key, cur + r.value);\n  }\n  return [...out.entries()].map(([key, value]) => ({ key, value }));\n}`
  );
}

/**
 * Creates a believable attempt history for every assessment card in a subject
 * that the demo data already marks as attempted, so its report opens the full
 * results page. Safe to call on every render: it no-ops once a card has been
 * seeded or has real attempts.
 */
export function ensureAssessmentDemoAttempts(
  detail: AcademicSubjectDetail,
  override: AcademicOverrideSubject | null,
): boolean {
  if (typeof window === "undefined") return false;
  const done = new Set(seededList());
  let changed = false;

  for (const item of detail.assessmentItems) {
    if (!item.attemptedAt) continue;
    const key = assessmentKey(detail.subject.id, item.id);
    if (done.has(key)) continue;
    done.add(key);
    changed = true;
    if (loadAssessmentAttempts(key).length > 0) continue;

    const session = buildAssessmentSession(detail, item.id, override);
    if (!session || session.questions.length === 0) continue;

    const rand = seeded(hashStr(key));
    const count = 1 + Math.floor(rand() * 3); // 1..3 attempts
    const finalScore = item.lastScore > 0 ? Math.round(item.lastScore) : 62;
    const questions = session.adaptive
      ? session.questions.slice(0, session.adaptive.length)
      : session.questions;

    const list: AssessmentAttempt[] = [];
    for (let i = 0; i < count; i++) {
      const step = (count - 1 - i) * (6 + Math.floor(rand() * 8));
      const jitter = i === count - 1 ? 0 : Math.round((rand() - 0.5) * 6);
      const target = Math.max(18, Math.min(100, finalScore - step + jitter));
      const daysAgo = (count - i) * (4 + Math.floor(rand() * 6));
      const submittedAt =
        Date.now() - daysAgo * DAY - Math.floor(rand() * 8) * 3_600_000;
      list.push(
        buildDemoAttempt(session, questions, target, i + 1, submittedAt, rand),
      );
    }
    if (list.length) saveAssessmentAttemptList(key, list);
  }

  // Configured (Ops-published) assessments that the demo presents as already
  // taken. Each blueprint fixes the final score, how many attempts sit behind
  // it and how long ago they were sat, so the reports and trends read the same
  // on every machine.
  for (const bp of CONFIGURED_BLUEPRINTS) {
    const configured = (override?.assessments ?? []).find(
      (a) => a.id === bp.assessmentId && a.published,
    );
    if (!configured) continue;
    const key = assessmentKey(detail.subject.id, bp.assessmentId);
    if (done.has(key)) continue;
    done.add(key);
    changed = true;
    if (loadAssessmentAttempts(key).length > 0) continue;

    const session = buildAssessmentSession(detail, bp.assessmentId, override);
    if (!session || session.questions.length === 0) continue;
    const questions = session.adaptive
      ? session.questions.slice(0, session.adaptive.length)
      : session.questions;

    const rand = seeded(hashStr(key));
    const list: AssessmentAttempt[] = [];
    for (let i = 0; i < bp.attempts; i++) {
      const step = (bp.attempts - 1 - i) * 9;
      const target = Math.max(20, Math.min(100, bp.score - step));
      const submittedAt =
        Date.now() - (bp.daysAgo + (bp.attempts - 1 - i) * 7) * DAY;
      list.push(
        buildDemoAttempt(session, questions, target, i + 1, submittedAt, rand),
      );
    }
    if (list.length) saveAssessmentAttemptList(key, list);
  }

  if (changed) markSeeded([...done]);
  return changed;
}

/**
 * Which configured assessments arrive pre-attempted in the demo. Anything not
 * listed here — notably "Foundations Viva — Try It" and "DBMS Round 1" — stays
 * unattempted so it can be sat live in front of a client.
 */
const CONFIGURED_BLUEPRINTS: {
  assessmentId: string;
  score: number;
  attempts: number;
  daysAgo: number;
}[] = [
  { assessmentId: "ops_as_dbms_found_objective", score: 78, attempts: 3, daysAgo: 4 },
  { assessmentId: "ops_as_dbms_found_mixed", score: 66, attempts: 2, daysAgo: 6 },
  { assessmentId: "ops_as_dbms_found_adaptive", score: 71, attempts: 2, daysAgo: 9 },
];


/**
 * Strong demo answers written against the rubric of each authored Foundations
 * assessment question, so a seeded report shows realistic coverage rather than
 * a generic paragraph that misses every rubric point.
 */
const DEMO_ANSWERS_BY_ID: Record<string, string> = {
  qb_as_dbms_6:
    "When data lives in separate files the same fact is duplicated across them, so one team updates their copy and the others are left stale. Once the copies disagree no file is authoritative, and reports built on different files contradict each other. A database keeps a single controlled copy and enforces constraints on it, so an update lands once and every reader sees the same value.",
  qb_as_dbms_15:
    "Logical data independence means the conceptual schema can change without every application being rewritten. For example, splitting a bulky student table into two related tables, or adding a column, only needs the views to be redefined; the screens built on those views keep working. In practice it lets a team evolve the model steadily instead of scheduling one coordinated rewrite across every application.",
  qb_as_dbms_7:
    "The three-schema architecture is worth its cost because it buys independence, and independence is what lets a team change its mind cheaply. My position is that it shapes design decisions more than any single modelling rule. Take a concrete example: adding an index to speed up a slow report is an internal-level change, so no application code moves — the team can tune performance without a release. A second example: splitting a wide table into two and exposing the old shape as a view is a conceptual change that leaves the external level untouched, because the applications keep reading the view they always read. The trade-off I would accept is a layer of indirection that makes debugging slower — a query problem now has to be traced through a view definition before you reach storage, and junior engineers find that harder. I accept that cost because the alternative, coupling every screen directly to physical storage, means every tuning decision becomes a coordinated rewrite. The decision rule I would follow is simple: expose views rather than base tables by default, and only break that rule where the performance evidence is measured, not assumed.",
  qb_as_dbms_8:
    "SELECT s.name, COUNT(e.subject_id) AS subjects FROM students s LEFT JOIN enrolments e ON e.student_id = s.id GROUP BY s.id, s.name ORDER BY subjects DESC;",
  qb_as_dbms_9:
    "Data is like the raw ingredients sitting on a kitchen shelf — flour, eggs, sugar. Information is the cake that comes out of the oven: someone can actually use it. So a column of exam marks is data, and 'the class average dropped nine points this term' is information, because it answers a question and someone can act on it. Where the analogy breaks down is that ingredients get used up when you cook, while the same data can be reused endlessly to produce completely different information — the same marks give you a class average, a pass rate, or a weak-topic list. That matters in practice because we store data once and derive many views from it, rather than storing every summary separately.",
};

/** Grades one synthetic attempt whose score lands close to `target` (0-100). */
function buildDemoAttempt(
  session: AssessmentSession,
  questions: AssessmentQuestion[],
  target: number,
  attemptNo: number,
  submittedAt: number,
  rand: () => number,
): AssessmentAttempt {
  const key = assessmentKey(session.subjectId, session.assessmentId);
  const attemptId = `${key}::demo-${attemptNo}`;

  const responses: ResponseMap = {};
  const outcomes: Record<string, QuestionOutcome> = {};
  let objectiveEarned = 0;
  let objectivePossible = 0;
  let writtenEarned = 0;
  let writtenPossible = 0;
  let correct = 0;
  let incorrect = 0;
  let skipped = 0;

  // Pick exactly how many questions land correct so the seeded score sits close
  // to the blueprint target instead of drifting with the random draw.
  const wantCount = Math.round((target / 100) * questions.length);
  const order = questions
    .map((_, idx) => ({ idx, r: rand() }))
    .sort((a, b) => a.r - b.r)
    .slice(0, wantCount)
    .map((e) => e.idx);
  const wantSet = new Set(order);

  questions.forEach((q, i) => {
    const marks = q.marks || 1;
    const wantCorrect = wantSet.has(i);


    if (q.answerFormat === "options") {
      objectivePossible += marks;
      const right = q.correctIndexes ?? [];
      const wrongIdx = q.options.findIndex((_, idx) => !right.includes(idx));
      const picked = wantCorrect
        ? right.slice(0, q.multi ? right.length : 1)
        : wrongIdx >= 0
          ? [wrongIdx]
          : [];
      if (picked.length === 0) {
        skipped += 1;
        outcomes[q.id] = { questionId: q.id, earned: 0, possible: marks, correct: false };
        responses[q.id] = { options: [] };
        return;
      }
      responses[q.id] = { options: picked };
      const ok =
        picked.length === right.length && picked.every((p) => right.includes(p));
      if (ok) {
        correct += 1;
        objectiveEarned += marks;
      } else {
        incorrect += 1;
      }
      outcomes[q.id] = {
        questionId: q.id,
        earned: ok ? marks : 0,
        possible: marks,
        correct: ok,
      };
      return;
    }

    // Written / spoken / code answer — graded with the same rubric grader the
    // real player uses, so the report shows genuine coverage feedback.
    const authored = DEMO_ANSWERS_BY_ID[q.id];
    const base =
      authored ??
      (q.answerFormat === "code"
        ? pseudoCode(q)
        : q.answerFormat === "voice"
          ? (DEMO_TRANSCRIPTS[i % DEMO_TRANSCRIPTS.length] ?? DEMO_TRANSCRIPTS[0])
          : (DEMO_WRITTEN_ANSWERS[i % DEMO_WRITTEN_ANSWERS.length] ??
              DEMO_WRITTEN_ANSWERS[0]));
    // A weaker attempt still says something sensible, it just stops earlier,
    // which the rubric scores lower on coverage and depth.
    const sentences = base.split(". ");
    const text = wantCorrect
      ? base
      : sentences.slice(0, Math.max(1, Math.ceil(sentences.length * 0.55))).join(". ").replace(/\.?$/, ".");
    responses[q.id] =
      q.answerFormat === "voice"
        ? { transcript: text, seconds: 50 + i * 15 }
        : { text };
    const rubric = gradeWritten(q, text);
    const earned = Math.round(rubric.score * marks * 100) / 100;
    writtenPossible += marks;
    writtenEarned += earned;
    if (rubric.score >= 0.5) correct += 1;
    else incorrect += 1;
    outcomes[q.id] = {
      questionId: q.id,
      earned,
      possible: marks,
      correct: rubric.score >= 0.5,
      rubric,
    };
  });

  const possible = objectivePossible + writtenPossible;
  const earned = objectiveEarned + writtenEarned;
  const seconds = Math.round(
    Math.min(session.durationMinutes * 60, questions.length * (70 + rand() * 50)),
  );
  const events = simulateCameraEvents(attemptId, seconds, session.proctoring.camera);

  return {
    key,
    attemptId,
    subjectId: session.subjectId,
    assessmentId: session.assessmentId,
    title: session.title,
    chapterName: session.chapterName,
    subjectName: session.subjectName,
    subjectCode: session.subjectCode,
    sourceLabel: session.sourceLabel,
    submittedAt,
    seconds,
    score: possible ? Math.round((earned / possible) * 100) : 0,
    passMark: session.passMark,
    objective: {
      earned: Math.round(objectiveEarned * 100) / 100,
      possible: objectivePossible,
    },
    written: {
      earned: Math.round(writtenEarned * 100) / 100,
      possible: writtenPossible,
    },
    correct,
    incorrect,
    skipped,
    total: questions.length,
    responses,
    questions,
    outcomes,
    attemptNo,
    ...(session.adaptive ? { adaptive: session.adaptive } : {}),
    ...(session.viva ? { viva: true } : {}),
    proctoring: {
      enabled: session.proctoring.camera,
      integrity: integrityScore(events),
      events,
    },
  };
}

/**
 * Builds a low-scoring demo report on the fly for an assessment that has no
 * stored attempt. Used by the result page so a live demo run that produced no
 * usable answers (gibberish speech, an aborted recording) still opens a full
 * report instead of an empty "you haven't taken this yet" card. Nothing is
 * persisted — a real attempt always takes precedence.
 */
export function buildFallbackDemoAttempt(
  detail: AcademicSubjectDetail,
  assessmentId: string,
  override: AcademicOverrideSubject | null,
): AssessmentAttempt | null {
  const session = buildAssessmentSession(detail, assessmentId, override);
  if (!session || session.questions.length === 0) return null;
  const questions = session.adaptive
    ? session.questions.slice(0, session.adaptive.length)
    : session.questions;
  const rand = seeded(hashStr(`${assessmentId}::fallback`));
  const attempt = buildDemoAttempt(session, questions, 28, 1, Date.now(), rand);
  return { ...attempt, attemptId: `${attempt.key}::live-demo` };
}
