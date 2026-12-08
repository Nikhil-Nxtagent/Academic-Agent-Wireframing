/**
 * "Your next steps" — the guided remediation plan shown on the practice
 * results page.
 *
 * The plan is built deterministically from the graded attempt:
 *  - rank the topics the student lost marks on, weighted by damage (marks
 *    missed) and accuracy;
 *  - for the top weak topics, recommend the authored Study > Learn lesson
 *    first (falling back to the best reading material when there is no
 *    lesson), then one supporting material, then a scoped AI Tutor turn
 *    seeded with the questions they actually missed;
 *  - add a single Bloom-skill step when one cognitive level is clearly
 *    weaker than the others;
 *  - always end on a fresh Custom Practice test generated over the weak
 *    topics (or a stretch test when there are none).
 *
 * No LLM is required for the structure: every question already carries its
 * topic and Bloom tags, and the Study material/lesson bindings are authored
 * in Operations Admin. The AI Tutor is used as the explanatory layer inside
 * a step, not as the planner.
 */
import { isCorrect, type PracticeAttempt } from "./attempt-store";
import type { PracticeQuestion } from "./practice-types";
import type { AdaptiveReport } from "./adaptive-engine";
import type {
  AcademicChapter,
  LearningItem,
  LearningResourceType,
} from "@/components/academic/subject-detail";

export type NextStepKind =
  | "lesson"
  | "material"
  | "tutor"
  | "skill"
  | "test";

export type NextStepTutorMode = "learn" | "doubt" | "practice" | "walkthrough";

export interface NextStep {
  id: string;
  kind: NextStepKind;
  title: string;
  reason: string;
  topicId?: string;
  topicName?: string;
  chapterId?: string;
  chapterName?: string;
  minutes?: number;
  /** Present on Bloom-skill steps. */
  bloomLevel?: string;
  /** Present on material steps — the Study item to open. */
  material?: LearningItem;
  /** Present on tutor steps. */
  tutorMode?: NextStepTutorMode;
  tutorPrompt?: string;
  /** Route link (lesson / skill / test steps). */
  to?: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
  /** Marks the terminal Custom Practice step. */
  final?: boolean;
}

/**
 * The planner only needs the graded questions — practice attempts grade from
 * option answers, assessments carry pre-graded outcomes (rubrics included).
 */
export interface NextStepsAttempt {
  attemptId: string;
  title: string;
  score: number;
  questions: PracticeQuestion[];
  isCorrect: (q: PracticeQuestion) => boolean;
}

export function fromPracticeAttempt(a: PracticeAttempt): NextStepsAttempt {
  return {
    attemptId: a.attemptId,
    title: a.title,
    score: a.score,
    questions: a.questions,
    isCorrect: (q) => isCorrect(q, a.answers[q.id]),
  };
}

export interface BuildNextStepsContext {
  subjectId: string;
  subjectName: string;
  chapters: AcademicChapter[];
  learningItems: LearningItem[];
  hasLesson: (topicId: string) => boolean;
  adaptiveReport?: AdaptiveReport | null;
}

const TYPE_RANK: Record<LearningResourceType, number> = {
  pdf: 0,
  ppt: 1,
  video: 2,
  youtube: 3,
  image: 4,
};

interface TopicRef {
  topicId: string;
  topicName: string;
  chapterId: string;
  chapterName: string;
}

interface TopicStat {
  ref: TopicRef;
  total: number;
  correct: number;
  missedMarks: number;
}

function resolveTopicRef(
  q: PracticeQuestion,
  ctx: BuildNextStepsContext,
): TopicRef | null {
  if (q.topicId) {
    for (const c of ctx.chapters) {
      const t = c.topics.find((tp) => tp.id === q.topicId);
      if (t)
        return {
          topicId: t.id,
          topicName: t.name,
          chapterId: c.id,
          chapterName: c.name,
        };
    }
    return {
      topicId: q.topicId,
      topicName: q.topicName,
      chapterId: q.chapterId ?? "",
      chapterName: q.chapterName ?? "",
    };
  }
  // Legacy persisted attempts pre-date topicId — resolve by name.
  const name = q.topicName;
  if (!name) return null;
  for (const c of ctx.chapters) {
    const t = c.topics.find((tp) => tp.name === name);
    if (t)
      return {
        topicId: t.id,
        topicName: t.name,
        chapterId: c.id,
        chapterName: c.name,
      };
  }
  return null;
}

function materialsForTopic(
  topicId: string,
  ctx: BuildNextStepsContext,
): LearningItem[] {
  const direct = ctx.learningItems.filter((m) => m.topicId === topicId);
  if (direct.length) return direct;
  const ref = ctx.learningItems.find((m) => m.topicId === topicId);
  if (ref) return [ref];
  return [];
}

function supportingMaterials(
  topicId: string,
  excludeType: LearningResourceType | undefined,
  ctx: BuildNextStepsContext,
): LearningItem[] {
  const items = materialsForTopic(topicId, ctx).filter(
    (m) => m.type !== excludeType,
  );
  return items.slice().sort((a, b) => TYPE_RANK[b.type] - TYPE_RANK[a.type]);
}

function bestReadingMaterial(
  topicId: string,
  ctx: BuildNextStepsContext,
): LearningItem | undefined {
  const items = materialsForTopic(topicId, ctx);
  if (!items.length) return undefined;
  return items.slice().sort((a, b) => TYPE_RANK[a.type] - TYPE_RANK[b.type])[0];
}

function difficultyFor(mastery: number | undefined, score: number): string {
  const m = mastery ?? score;
  if (m >= 70) return "Hard";
  if (m >= 45) return "Mixed";
  return "Easy";
}

interface BloomStat {
  bloom: string;
  total: number;
  correct: number;
}

function bloomStats(attempt: NextStepsAttempt): BloomStat[] {
  const map = new Map<string, BloomStat>();
  for (const q of attempt.questions) {
    const b = (q.bloomLevel || "understand").toLowerCase();
    const row = map.get(b) ?? { bloom: b, total: 0, correct: 0 };
    row.total += 1;
    if (attempt.isCorrect(q)) row.correct += 1;
    map.set(b, row);
  }
  return [...map.values()];
}

export function buildNextSteps(
  attempt: NextStepsAttempt,
  ctx: BuildNextStepsContext,
): NextStep[] {
  const steps: NextStep[] = [];
  let order = 0;
  const push = (s: Omit<NextStep, "id" | "order">) =>
    steps.push({ ...s, id: `step-${order++}` });

  // 1. Aggregate per-topic damage.
  const topicMap = new Map<string, TopicStat>();
  for (const q of attempt.questions) {
    const ref = resolveTopicRef(q, ctx);
    if (!ref) continue;
    const key = ref.topicId;
    const stat = topicMap.get(key) ?? {
      ref,
      total: 0,
      correct: 0,
      missedMarks: 0,
    };
    stat.total += 1;
    const ok = attempt.isCorrect(q);
    if (ok) stat.correct += 1;
    else stat.missedMarks += q.marks || 1;
    topicMap.set(key, stat);
  }

  const weak = [...topicMap.values()]
    .map((s) => {
      const acc = s.total ? s.correct / s.total : 1;
      return { s, acc };
    })
    .filter(({ s, acc }) => acc < 0.8 && s.total >= 1)
    .sort((a, b) =>
      b.s.missedMarks !== a.s.missedMarks
        ? b.s.missedMarks - a.s.missedMarks
        : a.acc - b.acc,
    )
    .slice(0, 3);

  const hasWeak = weak.length > 0;
  const missedByTopic = new Map<string, PracticeQuestion[]>();
  if (hasWeak) {
    for (const q of attempt.questions) {
      const ref = resolveTopicRef(q, ctx);
      if (!ref) continue;
      if (attempt.isCorrect(q)) continue;
      const arr = missedByTopic.get(ref.topicId) ?? [];
      arr.push(q);
      missedByTopic.set(ref.topicId, arr);
    }
  }

  // 2. Per weak topic: Revise → Watch/Read → Ask Tutor.
  for (const { s, acc } of weak) {
    const ref = s.ref;
    const accPct = Math.round(acc * 100);
    const hasLesson = ctx.hasLesson(ref.topicId);

    if (hasLesson) {
      push({
        kind: "lesson",
        title: `Revise the ${ref.topicName} lesson`,
        reason: `You scored ${accPct}% here. Re-read the interactive lesson before practising again — it covers exactly what tripped you up.`,
        topicId: ref.topicId,
        topicName: ref.topicName,
        chapterId: ref.chapterId,
        chapterName: ref.chapterName,
        minutes: 12,
        to: "/academic/dashboard/$subjectId/study/$topicId",
        params: { subjectId: ctx.subjectId, topicId: ref.topicId },
        search: { view: "learn" },
      });
    } else {
      const mat = bestReadingMaterial(ref.topicId, ctx);
      if (mat) {
        push({
          kind: "material",
          title: `Re-read: ${mat.title}`,
          reason: `No interactive lesson is published for ${ref.topicName} yet, so start with this reading material — you scored ${accPct}% on the topic.`,
          topicId: ref.topicId,
          topicName: ref.topicName,
          chapterId: ref.chapterId,
          chapterName: ref.chapterName,
          minutes: mat.durationMin ?? 10,
          material: mat,
        });
      } else {
        push({
          kind: "tutor",
          title: `Ask the Tutor to explain ${ref.topicName}`,
          reason: `There's no lesson or material bound here yet. Your AI Tutor can walk you through the concept — you scored ${accPct}% on the topic.`,
          topicId: ref.topicId,
          topicName: ref.topicName,
          chapterId: ref.chapterId,
          chapterName: ref.chapterName,
          minutes: 8,
          tutorMode: "learn",
          tutorPrompt: `Explain ${ref.topicName} from first principles — I missed questions on it in ${attempt.title}.`,
        });
      }
    }

    // Supporting material (only if a lesson was the revise step, or a second
    // distinct medium exists).
    const reviseWasLesson = hasLesson;
    const excludeType = reviseWasLesson
      ? undefined
      : bestReadingMaterial(ref.topicId, ctx)?.type;
    const support = supportingMaterials(ref.topicId, excludeType, ctx)[0];
    if (support) {
      push({
        kind: "material",
        title: `Then watch: ${support.title}`,
        reason: `A different angle on ${ref.topicName} — pair the reading with this ${support.type.toUpperCase()} to reinforce it.`,
        topicId: ref.topicId,
        topicName: ref.topicName,
        chapterId: ref.chapterId,
        chapterName: ref.chapterName,
        minutes: support.durationMin ?? 8,
        material: support,
      });
    }

    // Scoped tutor turn seeded with the missed questions.
    const missed = missedByTopic.get(ref.topicId) ?? [];
    const seedStems = missed
      .slice(0, 3)
      .map((q, i) => `Q${i + 1}: ${q.stem.split("\n")[0].slice(0, 120)}`)
      .join("\n");
    push({
      kind: "tutor",
      title: `Clear doubts on ${ref.topicName} with the Tutor`,
      reason: `Work through the questions you missed on this topic before moving on${missed.length ? ` — ${missed.length} missed here` : ""}.`,
      topicId: ref.topicId,
      topicName: ref.topicName,
      chapterId: ref.chapterId,
      chapterName: ref.chapterName,
      minutes: 6,
      tutorMode: "doubt",
      tutorPrompt: missed.length
        ? `I missed these questions on ${ref.topicName}:\n${seedStems}\nHelp me understand where my reasoning broke down.`
        : `Help me clarify common doubts on ${ref.topicName}.`,
    });
  }

  // 3. Bloom-skill step when one cognitive level is clearly behind.
  const blooms = bloomStats(attempt).filter((b) => b.total >= 2);
  if (blooms.length >= 2) {
    const withAcc = blooms.map((b) => ({
      ...b,
      acc: b.correct / b.total,
    }));
    const weakest = withAcc.reduce((a, b) => (b.acc < a.acc ? b : a));
    const others = withAcc.filter((b) => b !== weakest);
    const avgOthers =
      others.reduce((n, b) => n + b.acc, 0) / (others.length || 1);
    if (weakest.acc < 0.7 && avgOthers - weakest.acc >= 0.15) {
      const label =
        weakest.bloom.charAt(0).toUpperCase() + weakest.bloom.slice(1);
      push({
        kind: "skill",
        title: `Strengthen your ${label} thinking`,
        reason: `Across the whole set, your ${label}-tier answers lagged the rest (${Math.round(
          weakest.acc * 100,
        )}% vs ${Math.round(avgOthers * 100)}% average). Target it directly.`,
        minutes: 10,
        bloomLevel: weakest.bloom,
        to: "/academic/dashboard/$subjectId/custom-practice",
        params: { subjectId: ctx.subjectId },
        search: {
          btl: label,
          source: "result-skill",
          autostart: true,
        },
      });
    }
  }

  // 4. Terminal Custom Practice test over the weak topics (or a stretch test).
  const mastery = ctx.adaptiveReport?.mastery;
  const difficulty = difficultyFor(mastery, attempt.score);
  if (hasWeak) {
    const topicIds = weak.map(({ s }) => s.ref.topicId);
    push({
      kind: "test",
      title: "Take a fresh Custom Practice test on these topics",
      reason: `Now apply it. A short adaptive test over ${weak
        .map(({ s }) => s.ref.topicName)
        .join(", ")} will show whether the gaps have closed.`,
      minutes: 20,
      final: true,
      to: "/academic/dashboard/$subjectId/custom-practice",
      params: { subjectId: ctx.subjectId },
      search: {
        topics: topicIds.join(","),
        difficulty,
        source: "result",
        autostart: true,
      },
    });
  } else {
    push({
      kind: "test",
      title: "Push further with a stretch test",
      reason: `No weak topics — you're strong here. Stay sharp with a harder test across the same material.`,
      minutes: 20,
      final: true,
      to: "/academic/dashboard/$subjectId/custom-practice",
      params: { subjectId: ctx.subjectId },
      search: { difficulty: "Hard", source: "result", autostart: true },
    });
  }

  return steps;
}

/**
 * A single-topic remediation plan — the same step pattern as
 * `buildNextSteps`, but scoped to one weak topic (used by the dashboard
 * Weak Topics dialog). Deterministic; no LLM.
 */
export interface TopicNextStepsInput {
  topicId: string;
  topicName: string;
  chapterId: string;
  chapterName: string;
  score: number;
}

export function buildTopicNextSteps(
  topic: TopicNextStepsInput,
  ctx: BuildNextStepsContext,
): NextStep[] {
  const steps: NextStep[] = [];
  let order = 0;
  const push = (s: Omit<NextStep, "id" | "order">) =>
    steps.push({ ...s, id: `tstep-${order++}` });

  const ref: TopicRef = {
    topicId: topic.topicId,
    topicName: topic.topicName,
    chapterId: topic.chapterId,
    chapterName: topic.chapterName,
  };
  const hasLesson = ctx.hasLesson(ref.topicId);
  const pct = Math.round(topic.score);

  // 1. Revise — interactive lesson first, else best reading material.
  if (hasLesson) {
    push({
      kind: "lesson",
      title: `Revise the ${ref.topicName} lesson`,
      reason: `Your topic score is ${pct}%. Re-read the interactive lesson before practising again — it covers exactly what tripped you up.`,
      topicId: ref.topicId,
      topicName: ref.topicName,
      chapterId: ref.chapterId,
      chapterName: ref.chapterName,
      minutes: 12,
      to: "/academic/dashboard/$subjectId/study/$topicId",
      params: { subjectId: ctx.subjectId, topicId: ref.topicId },
      search: { view: "learn" },
    });
  } else {
    const mat = bestReadingMaterial(ref.topicId, ctx);
    if (mat) {
      push({
        kind: "material",
        title: `Start here: ${mat.title}`,
        reason: `No interactive lesson is published for ${ref.topicName} yet, so begin with this reading — your topic score is ${pct}%.`,
        topicId: ref.topicId,
        topicName: ref.topicName,
        chapterId: ref.chapterId,
        chapterName: ref.chapterName,
        minutes: mat.durationMin ?? 10,
        material: mat,
      });
    } else {
      push({
        kind: "tutor",
        title: `Ask the Tutor to explain ${ref.topicName}`,
        reason: `There's no lesson or material bound here yet. Your AI Tutor can walk you through the concept — your topic score is ${pct}%.`,
        topicId: ref.topicId,
        topicName: ref.topicName,
        chapterId: ref.chapterId,
        chapterName: ref.chapterName,
        minutes: 8,
        tutorMode: "learn",
        tutorPrompt: `Explain ${ref.topicName} from first principles — I'm weak on it (current score ${pct}%) in ${ctx.subjectName}.`,
      });
    }
  }

  // 2. Reinforce with a supporting material of a different medium.
  const excludeType = hasLesson
    ? undefined
    : bestReadingMaterial(ref.topicId, ctx)?.type;
  const support = supportingMaterials(ref.topicId, excludeType, ctx)[0];
  if (support) {
    push({
      kind: "material",
      title: `Then reinforce: ${support.title}`,
      reason: `A different angle on ${ref.topicName} — pair the first step with this ${support.type.toUpperCase()} to lock it in.`,
      topicId: ref.topicId,
      topicName: ref.topicName,
      chapterId: ref.chapterId,
      chapterName: ref.chapterName,
      minutes: support.durationMin ?? 8,
      material: support,
    });
  }

  // 3. Clear doubts with a scoped tutor turn.
  push({
    kind: "tutor",
    title: `Clear doubts on ${ref.topicName}`,
    reason: `Work through what's still unclear with your AI Tutor before testing yourself again.`,
    topicId: ref.topicId,
    topicName: ref.topicName,
    chapterId: ref.chapterId,
    chapterName: ref.chapterName,
    minutes: 6,
    tutorMode: "doubt",
    tutorPrompt: `I'm weak on "${ref.topicName}" in ${ref.chapterName} (${ctx.subjectName}). My current topic score is ${pct}%. Help me shore this up from first principles and target my gaps.`,
  });

  // 4. Terminal Custom Practice scoped to this topic.
  const difficulty = pct < 35 ? "Easy" : "Mixed";
  push({
    kind: "test",
    title: `Prove it: take a practice test on ${ref.topicName}`,
    reason: `Now apply it. A short adaptive test over this topic will show whether the gap has closed — score above 45% to clear it from your weak topics.`,
    topicId: ref.topicId,
    topicName: ref.topicName,
    chapterId: ref.chapterId,
    chapterName: ref.chapterName,
    minutes: 20,
    final: true,
    to: "/academic/dashboard/$subjectId/custom-practice",
    params: { subjectId: ctx.subjectId },
    search: {
      topics: ref.topicId,
      difficulty,
      source: "weak-topic",
      autostart: true,
    },
  });

  return steps;
}
