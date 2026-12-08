import { frozenQuestions } from "@/lib/ops/published-pool";
import { CURRENT_STUDENT_ID, generatePaper, usesGeneratedPaper } from "@/lib/ops/generate-paper";
import { filterPool, shuffleModeOf } from "@/lib/ops/set-rules";
import { assessmentKey, loadAssessmentProgress } from "./assessment-attempt-store";
/**
 * Resolves an assessment card into a concrete, playable session.
 *
 * Priority:
 *  1. A published assessment configured in Operations Admin (subject → Assessments),
 *     drawing questions from that subject's **assessment** question bank.
 *  2. Deterministic demo questions covering every answer format so each card is
 *     playable before an admin configures the subject.
 */
import { DEFAULT_ADAPTIVE } from "../practice/adaptive-engine";
import type { AcademicOverrideSubject } from "@/data/academic-bridge";
import type { QuestionItem } from "@/data/mockStore";
import type { AcademicSubjectDetail, AssessmentItem } from "@/components/academic/subject-detail";
import {
  DEFAULT_PROCTORING,
  type AnswerFormat,
  type AssessmentQuestion,
  type AssessmentSession,
} from "./assessment-types";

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

function shuffle<T>(items: T[], seed: number): T[] {
  const rand = seeded(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const formatOf = (t: QuestionItem["type"]): AnswerFormat =>
  t === "short" ? "short" : t === "essay" ? "essay" : t === "code" ? "code" : t === "voice" || t === "video" ? "voice" : "options";

/**
 * Viva questions are always spoken, even if the authored `type` differs. We map
 * them onto a voice answer format with the question's rubric / model answer so
 * the existing voice recorder and rubric grader handle them unchanged.
 */
function toAssessmentQuestion(
  q: QuestionItem,
  topicName: string,
  shuffleOptions: boolean,
  seed: number,
  viva = false,
  marking: "full" | "partial" = "full",
): AssessmentQuestion {
  if (viva) {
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
      // Pre-generated examiner audio; never generated during an attempt.
      ttsUrl: q.ttsStatus === "ready" || (!q.ttsStatus && q.ttsUrl) ? q.ttsUrl : undefined,
    };
  }
  // Option ids are the option's place in the bank question, so they survive shuffling.
  const paired = q.options.map((text, i) => ({
    id: `o${i + 1}`,
    text,
    media: q.optionMedia?.[i] ?? null,
    correct: q.correctIndexes.includes(i),
  }));
  const ordered = shuffleOptions ? shuffle(paired, seed) : paired;
  const answerFormat = formatOf(q.type);
  return {
    id: q.id,
    stem: q.stem,
    media: q.media,
    options: answerFormat === "options" ? ordered.map((o) => ({ id: o.id, text: o.text, media: o.media })) : [],
    correctOptionIds: answerFormat === "options" ? ordered.filter((o) => o.correct).map((o) => o.id) : undefined,
    correctIndexes:
      answerFormat === "options"
        ? ordered.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0)
        : [0],
    multi: q.type === "multi",
    explanation: q.explanation,
    bloomLevel: q.bloomLevel,
    difficulty: q.difficulty,
    topicName,
    marks: q.marks || 1,
    // Assessments always use the paper's marking, never the question's.
    marking,
    answerFormat,
    wordLimit: answerFormat === "essay" ? { min: q.wordMin ?? 400, max: q.wordMax ?? 500 } : undefined,
    language: q.language,
    starterCode: q.starterCode,
    maxRecordSeconds: q.maxRecordSeconds ?? 120,
    rubricPoints: q.rubricPoints,
    modelAnswer: q.answerText,
  };
}

// ---------------------------------------------------------------- demo bank

type DemoSpec = Omit<AssessmentQuestion, "id" | "topicName">;

function demoSpecs(topic: string, chapter: string, subject: string): DemoSpec[] {
  return [
    {
      stem: `Which statement best captures the purpose of ${topic} within ${chapter}?`,
      options: [
        { text: `It defines how ${topic} behaves under normal working conditions` },
        { text: `It is a naming convention with no behavioural meaning` },
        { text: `It applies only to hardware, never to design decisions` },
        { text: `It is only relevant during final examinations` },
      ],
      correctIndexes: [0],
      multi: false,
      explanation: `${topic} is a behavioural idea — it tells you what happens, not just what something is called.`,
      bloomLevel: "understand",
      difficulty: "easy",
      marks: 1,
      answerFormat: "options",
    },
    {
      stem: `Study the diagram, then select every statement that is true about ${topic}.`,
      media: {
        kind: "image",
        url: "/materials/er-diagram.svg",
        caption: `Reference diagram — ${chapter}`,
      },
      options: [
        { text: "Entities are connected by clearly named relationships" },
        { text: "Attributes hang off the entity they describe" },
        { text: "The diagram fixes the physical storage layout" },
        { text: "Relationship names are optional and can be dropped" },
      ],
      correctIndexes: [0, 1],
      multi: true,
      explanation:
        "A conceptual diagram names entities, their attributes and the relationships between them; it says nothing about physical storage.",
      bloomLevel: "analyze",
      difficulty: "medium",
      marks: 2,
      answerFormat: "options",
    },
    {
      stem: `Watch the clip, then answer: what should you check first when applying ${topic} to a real problem?`,
      media: {
        kind: "video",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        caption: "Short walkthrough clip",
      },
      options: [
        { text: "Whether the assumptions behind the model still hold" },
        { text: "The colour scheme of the diagram" },
        { text: "How long the clip runs" },
        { text: "The font used in the slides" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Techniques transfer only when their assumptions hold — that is the first thing to verify before applying them.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
      answerFormat: "options",
    },
    {
      stem: `Listen to the clip and answer: which factor turns the readings described into usable information?`,
      media: {
        kind: "audio",
        url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        caption: "Audio clip — data, context and meaning",
      },
      options: [
        { text: "Comparing them against a context someone can act on" },
        { text: "Storing them in a larger table" },
        { text: "Sorting them alphabetically" },
        { text: "Backing them up nightly" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Raw readings become information only once they are placed against a threshold, a trend or a decision.",
      bloomLevel: "understand",
      difficulty: "medium",
      marks: 1,
      answerFormat: "options",
    },
    {
      stem: `In one or two sentences, define ${topic} in your own words.`,
      options: [],
      correctIndexes: [0],
      multi: false,
      explanation: `A good definition names what ${topic} is, what problem it solves and where it applies.`,
      bloomLevel: "remember",
      difficulty: "easy",
      marks: 2,
      answerFormat: "short",
      rubricPoints: [
        `States clearly what ${topic} means`,
        `Mentions the problem ${topic} solves`,
        `Gives a context or example where it applies`,
      ],
      modelAnswer: `${topic} is the idea that ... It solves the problem of ... and applies whenever ...`,
    },
    {
      stem: `Essay: evaluate how ${topic} shapes the design decisions a team makes in ${subject}. Argue a position, support it with at least two concrete examples, and state one trade-off you would accept.`,
      media: {
        kind: "image",
        url: "/materials/information-chart.svg",
        caption: "Supporting exhibit — summarised outcomes",
      },
      options: [],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Strong essays take a position, defend it with concrete evidence, and acknowledge the cost of the choice.",
      bloomLevel: "evaluate",
      difficulty: "hard",
      marks: 10,
      answerFormat: "essay",
      wordLimit: { min: 400, max: 500 },
      rubricPoints: [
        "States a clear position on the question asked",
        "Supports the position with at least two concrete examples",
        "Explains a trade-off or limitation honestly",
        "Connects the argument back to design decisions in practice",
        "Closes with a reasoned conclusion rather than a summary",
      ],
      modelAnswer:
        "A strong response argues a position, grounds it in two worked examples, names the trade-off it accepts, and closes with a decision rule a team could follow.",
    },
    {
      stem: `Write a query that returns every student together with the number of subjects they are enrolled in, ordered from most to fewest.\n\nTables: students(id, name), enrolments(student_id, subject_id)`,
      options: [],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The join keeps students without enrolments only if it is a LEFT JOIN; grouping by the student and counting the enrolment rows gives the total, and ORDER BY ... DESC sorts it.",
      bloomLevel: "apply",
      difficulty: "hard",
      marks: 8,
      answerFormat: "code",
      language: "sql",
      starterCode: "SELECT\n  -- your columns here\nFROM students s\n",
      rubricPoints: [
        "Selects the student name alongside a COUNT aggregate",
        "Joins students to enrolments on the student id",
        "Groups by the student before counting",
        "Orders the result descending by the count",
      ],
      modelAnswer:
        "SELECT s.name, COUNT(e.subject_id) AS subjects FROM students s LEFT JOIN enrolments e ON e.student_id = s.id GROUP BY s.id, s.name ORDER BY subjects DESC;",
    },
    {
      stem: `Speak your answer: explain ${topic} to a first-year student who has never seen it before. Use an analogy, then say where the analogy breaks down.`,
      options: [],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Explaining simply proves understanding; knowing where the analogy fails proves you understand its limits too.",
      bloomLevel: "understand",
      difficulty: "medium",
      marks: 6,
      answerFormat: "voice",
      maxRecordSeconds: 120,
      rubricPoints: [
        `Explains ${topic} in plain, non-technical language`,
        "Uses a concrete analogy the listener would recognise",
        "Names where the analogy breaks down",
        "Ends with why the idea matters in practice",
      ],
      modelAnswer: `${topic} is like ... The analogy holds because ..., but it breaks down when ...`,
    },
    {
      stem: `True or false: ${topic} can be applied without first understanding the data it operates on.`,
      options: [{ text: "True" }, { text: "False" }],
      correctIndexes: [1],
      multi: false,
      explanation:
        "False. Every technique here depends on the shape and meaning of the underlying data.",
      bloomLevel: "remember",
      difficulty: "easy",
      marks: 1,
      answerFormat: "options",
    },
    {
      stem: `A team reports that their results changed after they reorganised the data, even though no values were edited. Which explanation is most likely?`,
      options: [
        { text: "The reorganisation changed which rows the aggregation grouped together" },
        { text: "Reorganising data always corrupts it" },
        { text: "The database silently rounded every number" },
        { text: "Column order determines the value of an aggregate" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Aggregates depend on grouping. Reshaping rows changes the groups, so the summary changes even when no value did.",
      bloomLevel: "analyze",
      difficulty: "hard",
      marks: 2,
      answerFormat: "options",
    },
  ];
}

function buildDemoQuestions(item: AssessmentItem, subjectName: string, count: number) {
  const specs = shuffle(
    demoSpecs(item.chapterName, item.chapterName, subjectName),
    hashStr(item.id),
  );
  const out: AssessmentQuestion[] = [];
  for (let i = 0; i < Math.max(count, 6); i++) {
    const spec = specs[i % specs.length];
    out.push({ ...spec, id: `${item.id}-demo-${i}`, topicName: item.chapterName });
  }
  return out;
}

// ------------------------------------------------------------------ resolve

export function buildAssessmentSession(
  detail: AcademicSubjectDetail,
  assessmentId: string,
  override: AcademicOverrideSubject | null,
): AssessmentSession | null {
  const item = detail.assessmentItems.find((a) => a.id === assessmentId) ?? null;
  const configuredById =
    (override?.assessments ?? []).find((a) => a.id === assessmentId && a.published) ?? null;

  // Playable when either a deterministic demo card or a configured Ops assessment exists.
  if (!item && !configuredById) return null;

  const fallbackChapterName =
    detail.chapters[0]?.name ?? detail.subject.name ?? "Assessment";
  const chapterName = item?.chapterName ?? fallbackChapterName;

  const seed = hashStr(assessmentId);
  const bank = (override?.assessmentQuestions ?? []).filter((q) => q.published && q.active !== false);

  let questions: AssessmentQuestion[] = [];
  let title = configuredById?.title ?? item?.title ?? "Assessment";
  let instructions =
    "Answer every question. Your camera stays on for the duration of the assessment; leaving the tab is recorded.";
  let durationMinutes = configuredById?.durationMinutes ?? item?.durationMin ?? 30;
  let totalMarks = 0;
  let passMark = 40;
  let attemptsAllowed = 2;
  let negativeMarking = 0;
  let source: AssessmentSession["source"] = "demo";
  let sourceLabel = "Demo assessment paper";
  let setId: string | undefined;
  let proctoring = { ...DEFAULT_PROCTORING };
  let adaptive: AssessmentSession["adaptive"];
  let window: AssessmentSession["window"];
  let viva: AssessmentSession["viva"];

  if (configuredById) {
    const a = configuredById;
    const isViva = !!a.viva;
    const topicNameFor = (topicId?: string) =>
      override?.chapters.flatMap((c) => c.topics).find((t) => t.id === topicId)?.name ??
      chapterName;

    // Viva assessments draw only viva-flagged bank questions; regular
    // assessments exclude them so the two pools stay independent.
    // The paper's filters narrow the bank in every mode and every bucket.
    const useBank = (frozenQuestions(a, bank) ?? filterPool(a, bank)).filter((q) => (isViva ? !!q.viva || q.type === "voice" : !q.viva));
    const shuffleMode = shuffleModeOf(a);
    const bucketsMode = a.mode === "buckets";
    // An attempt in progress keeps the paper it was given: made once, saved, shown again on resume.
    const savedPaper = a.adaptive && a.mode !== "custom" && a.mode !== "manual" && !bucketsMode
      ? undefined
      : loadAssessmentProgress(assessmentKey(detail.subject.id, assessmentId))?.paper;
    // Buckets, Pick from bank and Auto-with-counts papers all come from the shared generator.
    const generated = !savedPaper?.length && usesGeneratedPaper(a);
    const paper = generated
      ? generatePaper(a, CURRENT_STUDENT_ID, {
          bank: "assessment",
          eligible: useBank,
          library: (override?.questionBuckets ?? []).filter((b) => b.bank === "assessment"),
        })
      : null;
    // The bank no longer meets the paper's counts: block new attempts.
    if (generated && !paper) return null;
    const paperMeta = new Map((paper ?? []).map((p) => [p.question.id, p]));
    let picked: QuestionItem[] = paper
      ? paper.map((p) => p.question)
      : a.mode === "custom"
        ? (a.customQuestions ?? [])
        : a.published && a.publicationPool ? useBank : useBank.filter(
              (q) =>
                ((a.chapterIds ?? []).length === 0 || (q.chapterId ? a.chapterIds.includes(q.chapterId) : true)) &&
                (!a.difficulty || a.difficulty === "Mixed" || q.difficulty === a.difficulty.toLowerCase()) &&
                ((a.bloomMix ?? []).length === 0 || (a.bloomMix ?? []).some((b) => b === q.bloomLevel)),
            );
    if (a.mode !== "custom" && picked.length === 0) picked = useBank;

    const adaptiveOn = !!a.adaptive && a.mode !== "custom" && a.mode !== "manual" && !bucketsMode;
    if (picked.length > 0) {
      const mapped = picked.map((q, i) =>
        // Assessments never shuffle options.
        toAssessmentQuestion(q, topicNameFor(q.topicId), false, seed + i * 31, isViva, a.multiMarking ?? "full"),
      );
      if (adaptiveOn && mapped.length >= 4) {
        const length = Math.max(3, Math.min(a.adaptiveLength ?? DEFAULT_ADAPTIVE.length, mapped.length));
        adaptive = {
          ...DEFAULT_ADAPTIVE,
          start: a.adaptiveStart ?? DEFAULT_ADAPTIVE.start,
          length,
          minQuestions: Math.min(length, a.adaptiveMinQuestions ?? DEFAULT_ADAPTIVE.minQuestions),
          earlyStop: a.adaptiveEarlyStop !== false,
          coverage: a.adaptiveCoverage ?? DEFAULT_ADAPTIVE.coverage,
          precision: a.adaptivePrecision ?? "standard",
          pool: mapped,
        };
        questions = mapped.slice(0, length);
        sourceLabel = isViva
          ? "Viva voce — adaptive assessment configured in Operations Admin"
          : "Adaptive assessment configured in Operations Admin";
      } else {
        // A generated paper is already in its final order (shuffle is its last step).
        const ordered = paper || shuffleMode !== "all" ? mapped : shuffle(mapped, seed);
        const want = paper ? ordered.length : (a.totalQuestions ?? a.questionCount);
        questions = savedPaper?.length
          ? savedPaper
          : ordered.slice(0, Math.min(ordered.length, want || ordered.length)).map((q, i) => ({
              ...q,
              position: i + 1,
              isPinned: paperMeta.get(q.id)?.isPinned ?? false,
              bucketId: paperMeta.get(q.id)?.bucketId ?? null,
            }));
        sourceLabel = isViva
          ? "Viva voce assessment configured in Operations Admin"
          : "Configured in Operations Admin";
      }
      title = a.title;
      instructions = a.instructions || instructions;
      durationMinutes = a.durationMinutes || durationMinutes;
      // Total marks is calculated: the sum of the paper.
      totalMarks = 0;
      passMark = a.passMark ?? 40;
      attemptsAllowed = a.attemptsAllowed ?? 1;
      negativeMarking = isViva ? 0 : (a.negativeMarking ?? 0);
      // Viva needs the camera and microphone — they are forced on and locked.
      proctoring = isViva
        ? {
            camera: true,
            microphone: true,
            fullScreen: a.proctoring?.fullScreen ?? true,
            tabSwitchLimit: a.proctoring?.tabSwitchLimit ?? 3,
          }
        : {
            camera: a.proctoring?.camera ?? !!a.proctored,
            microphone: a.proctoring?.microphone ?? !!a.proctored,
            fullScreen: a.proctoring?.fullScreen ?? true,
            tabSwitchLimit: a.proctoring?.tabSwitchLimit ?? 3,
          };
      source = "configured";
      setId = a.id;
      viva = isViva
        ? {
            thinkSeconds: a.vivaThinkSeconds ?? 20,
            answerSeconds: a.vivaAnswerSeconds ?? 120,
            followUps: Math.min(2, a.vivaFollowUps ?? 1),
            retake: a.vivaRetake !== false,
          }
        : undefined;

      const sched = (override?.schedules?.[a.id] ?? [])[0];
      if (sched) {
        window = {
          opensAt: sched.opensAt,
          closesAt: sched.dueAt || sched.closesAt,
          allowLate: sched.allowLate,
        };
      } else if (a.closesOn) {
        // No batch schedule: the paper's own dates apply (a closing date alone = open until then).
        window = { opensAt: a.opensOn ? `${a.opensOn}T00:00` : "", closesAt: `${a.closesOn}T23:59` };
      }
    }
  }

  if (questions.length === 0 && item) {
    questions = buildDemoQuestions(item, detail.subject.name, Math.min(item.questionCount, 10));
  }
  if (!totalMarks) totalMarks = questions.reduce((s, q) => s + q.marks, 0);

  return {
    assessmentId,
    setId,
    subjectId: detail.subject.id,
    subjectName: detail.subject.name,
    subjectCode: detail.subject.code,
    title,
    chapterName,
    instructions,
    durationMinutes,
    totalMarks,
    passMark,
    attemptsAllowed,
    negativeMarking,
    source,
    sourceLabel,
    window,
    proctoring,
    questions,
    adaptive,
    viva,
  };
}
