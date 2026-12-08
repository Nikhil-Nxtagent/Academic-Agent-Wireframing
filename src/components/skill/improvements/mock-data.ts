// Mock data for the Area of Improvements (Skill Agent) screens.
// Deterministic, seeded fixtures keyed off existing SUBJECTS / ASSESSMENTS.

import { ASSESSMENTS, SUBJECTS } from "../mock-data";

export type Band = "Emerging" | "Developing" | "Proficient" | "Interview-Ready";

export function bandFor(score: number): Band {
  if (score >= 80) return "Interview-Ready";
  if (score >= 65) return "Proficient";
  if (score >= 45) return "Developing";
  return "Emerging";
}

export type AssessmentSummary = {
  knowledge: { score: number; band: Band };
  delivery: { score: number; band: Band };
  quadrant: { confidence: number; competence: number; interpretation: string };
  subSkillHeatmap: { topic: string; scorePct: number }[];
  deliveryProfile: {
    fillerRatio: number; // %
    wpm: number;
    pauseRate: number; // pauses per minute
    structureScore: number; // 0..100
    narrative: string;
  };
  consistency: { mean: number; stdDev: number; perQuestion: number[]; label: string };
  priorityActions: { title: string; type: "knowledge" | "delivery"; rationale: string }[];
};

export type QuestionReview = {
  index: number;
  text: string;
  subSkillTag: string;
  difficulty: "Easy" | "Medium" | "Hard";
  transcript: string;
  modelAnswer: string;
  coverage: { hit: number; total: number; points: { label: string; hit: boolean }[] };
  gaps: { label: string; kind: "gap" | "misconception" }[];
  videoUrl?: string;
  correctness: "correct" | "partial" | "incorrect";
  statedConfidence: "Low" | "Medium" | "High";
  knowledgeScore: number;
  deliveryScore: number;
  relevancyScore: number;
  termMatchScore: number;
  bloomLevel:
    | "Remember"
    | "Understand"
    | "Apply"
    | "Analyze"
    | "Evaluate"
    | "Create";
};

// ---------- Helpers (deterministic pseudo-random) ----------

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)];
}

function clamp(n: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

// ---------- Subject → topic pool (drawn from SUBJECTS) ----------

function subjectTopics(subjectId: string): string[] {
  const subj = SUBJECTS.find((s) => s.id === subjectId);
  if (!subj) return ["Concepts", "Application", "Edge cases"];
  const topics = subj.chapters.flatMap((c) => c.topics.map((t) => t.name));
  return topics.length > 0 ? topics.slice(0, 6) : [subj.name];
}

// ---------- Build summary ----------

export function getAssessmentSummary(assessmentId: string): AssessmentSummary {
  const a = ASSESSMENTS.find((x) => x.id === assessmentId);
  const seed = hashStr(assessmentId);
  const r = seededRand(seed);
  const base = a?.scorePct ?? 35 + Math.floor(r() * 50);

  const knowledge = clamp(base + (r() * 14 - 7));
  const delivery = clamp(base + (r() * 18 - 4));

  const competence = knowledge;
  const confidence = clamp(delivery * 0.6 + 30 + (r() * 12 - 6));

  const interpretation =
    competence >= 60 && confidence >= 60
      ? "Strong and self-assured — keep stretching with harder problems."
      : competence >= 60 && confidence < 60
        ? "Capable but hesitant — practice speaking your reasoning aloud."
        : competence < 60 && confidence >= 60
          ? "Confident but shaky on fundamentals — revisit core concepts."
          : "Early stage — focus on one core topic at a time before mock attempts.";

  const topics = subjectTopics(a?.subjectId ?? "");
  const subSkillHeatmap = topics.map((topic) => ({
    topic,
    scorePct: clamp(base + (r() * 50 - 25)),
  }));

  const fillerRatio = +(2 + r() * 8).toFixed(1);
  const wpm = Math.round(110 + r() * 50);
  const pauseRate = +(2 + r() * 6).toFixed(1);
  const structureScore = clamp(40 + r() * 50);

  const deliveryProfile = {
    fillerRatio,
    wpm,
    pauseRate,
    structureScore,
    narrative:
      structureScore >= 65
        ? "Your delivery is well-structured and easy to follow. Trim filler words to sound even more polished."
        : "Your delivery wanders between ideas. Try a Point-Reason-Example pattern to add structure.",
  };

  const perQuestion = Array.from({ length: 10 }, () =>
    clamp(base + (r() * 60 - 30))
  );
  const mean = Math.round(perQuestion.reduce((s, n) => s + n, 0) / perQuestion.length);
  const variance =
    perQuestion.reduce((s, n) => s + (n - mean) ** 2, 0) / perQuestion.length;
  const stdDev = Math.round(Math.sqrt(variance));
  const consistency = {
    mean,
    stdDev,
    perQuestion,
    label:
      stdDev < 12
        ? `Steady around ${Math.round(mean / 10)}/10`
        : `Swinging between ${Math.round(Math.min(...perQuestion) / 10)} and ${Math.round(Math.max(...perQuestion) / 10)}/10`,
  };

  // Priority actions — pick weakest topic + delivery weak point + a stretch
  const sortedTopics = [...subSkillHeatmap].sort((a, b) => a.scorePct - b.scorePct);
  const weakest = sortedTopics[0];
  const second = sortedTopics[1] ?? weakest;
  const priorityActions: AssessmentSummary["priorityActions"] = [
    {
      title: `Revise ${weakest.topic}`,
      type: "knowledge",
      rationale: `Lowest sub-skill at ${weakest.scorePct}%. A focused 30-min refresher will lift your overall knowledge score.`,
    },
    {
      type: "delivery",
      title:
        fillerRatio > 6
          ? "Cut filler words by half"
          : structureScore < 60
            ? "Practice the Point-Reason-Example pattern"
            : "Slow down to 130–140 WPM for clarity",
      rationale:
        fillerRatio > 6
          ? `Your filler ratio is ${fillerRatio}% — interviewers notice above 5%.`
          : structureScore < 60
            ? "Your answers jump between ideas. Structure boosts clarity and confidence."
            : `You're at ${wpm} WPM. Slowing slightly improves perceived confidence.`,
    },
    {
      title: `Solve 3 problems on ${second.topic}`,
      type: "knowledge",
      rationale: `Second-weakest area at ${second.scorePct}%. Active practice cements the concept.`,
    },
  ];

  return {
    knowledge: { score: knowledge, band: bandFor(knowledge) },
    delivery: { score: delivery, band: bandFor(delivery) },
    quadrant: { confidence, competence, interpretation },
    subSkillHeatmap,
    deliveryProfile,
    consistency,
    priorityActions,
  };
}

// ---------- Question-level fixtures ----------

const SAMPLE_QUESTION_TEMPLATES = [
  "Explain {topic} and walk through a real-world example.",
  "What is the time complexity of {topic} and why?",
  "Compare {topic} with an alternative approach and discuss trade-offs.",
  "How would you debug a system where {topic} is failing intermittently?",
  "Design a small system that uses {topic} as a core building block.",
  "What are common pitfalls when implementing {topic}?",
  "Walk me through how {topic} works under the hood.",
  "When would you NOT use {topic}? Give a concrete example.",
  "Optimize a naive implementation of {topic} step by step.",
  "How does {topic} interact with concurrency or scale?",
];

const DIFFICULTIES: QuestionReview["difficulty"][] = ["Easy", "Medium", "Hard"];
const BLOOMS: QuestionReview["bloomLevel"][] = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];

type CuratedQuestion = {
  text: string;
  transcript: string;
  modelAnswer: string;
  points: { label: string; hit: boolean }[];
  gaps: { label: string; kind: "gap" | "misconception" }[];
  scores?: { knowledge: number; delivery: number; relevancy: number; termMatch: number };
};

const CURATED_QUESTIONS: Record<string, Record<number, CuratedQuestion>> = {
  "as-c-r1": {
    0: {
      text: "Explain the primitive data types in C and walk through a real-world example.",
      transcript:
        "So, data types in C are basically things like int, char, float... uh, you use them to declare variables. Like, int x = 10; that's an integer. I think char is for one letter and float is for decimals.",
      modelAnswer:
        "C provides primitive types (int, char, float, double, void) plus modifiers (short, long, signed, unsigned). Sizes are platform-dependent — use sizeof or fixed-width types from <stdint.h> when portability matters. Example: storing a sensor reading as float vs double trades 4 bytes for ~7 digits of precision against 8 bytes for ~15 digits.",
      points: [
        { label: "Names primitive types (int, char, float, double, void)", hit: true },
        { label: "Mentions size/range varies by platform", hit: false },
        { label: "Distinguishes signed vs unsigned", hit: true },
        { label: "References <stdint.h> or sizeof for portability", hit: false },
        { label: "Gives a concrete declaration example", hit: true },
      ],
      gaps: [
        { label: "Did not mention size_t or fixed-width types for portable code", kind: "gap" },
        { label: "Skipped float vs double precision trade-off", kind: "gap" },
        { label: "Claimed char is always 1 byte and exactly 8 bits on every platform", kind: "misconception" },
      ],
      scores: { knowledge: 62, delivery: 78, relevancy: 70, termMatch: 55 },
    },
    1: {
      text: "What is the time complexity of a linear search over an array, and why?",
      transcript:
        "Um, linear search is O(n) because you go through the array one by one. Worst case you check everything. I don't really remember the best case though.",
      modelAnswer:
        "Linear search inspects each element until it finds the target or exhausts the array, so worst-case and average-case complexity is O(n) and best-case (target at index 0) is O(1). Space is O(1). It's the right choice on unsorted data or very small arrays where cache locality dominates.",
      points: [
        { label: "States worst-case O(n)", hit: true },
        { label: "Mentions best-case O(1)", hit: false },
        { label: "Notes O(1) auxiliary space", hit: false },
        { label: "Justifies why each element must be checked", hit: true },
      ],
      gaps: [
        { label: "Did not state best-case complexity", kind: "gap" },
        { label: "Confused average-case with worst-case", kind: "misconception" },
      ],
      scores: { knowledge: 55, delivery: 82, relevancy: 60, termMatch: 50 },
    },
    2: {
      text: "Compare control structures (if/else vs switch) in C and discuss trade-offs.",
      transcript:
        "Switch is faster than if-else I think, because the compiler makes a jump table. If-else is more flexible because you can do ranges and stuff. You always need break in switch otherwise it falls through.",
      modelAnswer:
        "if/else handles arbitrary boolean expressions including ranges and compound conditions; switch dispatches on a single integer/char value and is often compiled to a jump table for O(1) dispatch on dense cases. Switch requires break to prevent fallthrough (intentional fallthrough is a common bug source). Prefer switch for many discrete equality checks on the same variable, if/else for ranges or complex predicates.",
      points: [
        { label: "Notes switch dispatches on integral/char only", hit: true },
        { label: "Mentions jump-table optimisation for switch", hit: true },
        { label: "Calls out fallthrough behaviour and break", hit: true },
        { label: "Recommends if/else for ranges or complex predicates", hit: false },
        { label: "Discusses readability/maintenance trade-off", hit: false },
      ],
      gaps: [
        { label: "Did not give a concrete rule for when to choose each", kind: "gap" },
        { label: "Said switch is 'always' faster than if/else", kind: "misconception" },
      ],
      scores: { knowledge: 75, delivery: 70, relevancy: 80, termMatch: 72 },
    },
    3: {
      text: "How would you debug a program where a pointer dereference is failing intermittently?",
      transcript:
        "I would print the pointer value before using it. Maybe use gdb to step through. If it's intermittent it's probably uninitialized memory or something getting freed.",
      modelAnswer:
        "Reproduce under a memory checker (valgrind, AddressSanitizer) to catch use-after-free, double-free, and uninitialized reads — these explain most intermittent dereference failures. Add asserts on pointer != NULL and on invariants before deref. In gdb, use watchpoints on the pointer's storage to find who mutates it, and check for stack corruption from buffer overruns nearby.",
      points: [
        { label: "Reaches for valgrind / AddressSanitizer", hit: false },
        { label: "Considers uninitialized memory", hit: true },
        { label: "Considers use-after-free", hit: true },
        { label: "Mentions gdb watchpoints or breakpoints", hit: true },
        { label: "Suggests defensive asserts on NULL/invariants", hit: false },
      ],
      gaps: [
        { label: "Did not mention sanitizers as the first-line tool", kind: "gap" },
        { label: "Skipped stack corruption from adjacent buffer overruns", kind: "gap" },
      ],
      scores: { knowledge: 65, delivery: 60, relevancy: 68, termMatch: 58 },
    },
    4: {
      text: "Design a small program that uses dynamic memory allocation as a core building block.",
      transcript:
        "I'd write a program that reads numbers and stores them in an array using malloc. If it gets full I realloc to double the size. At the end I free the memory.",
      modelAnswer:
        "A growable int vector: struct with data pointer, length, capacity. push() reallocs to 2x capacity when full (amortised O(1)). Always check malloc/realloc return for NULL, free on shutdown, and zero the pointer after free to avoid double-free. Document ownership: who allocates, who frees.",
      points: [
        { label: "Uses malloc and realloc with doubling strategy", hit: true },
        { label: "Calls free at the end", hit: true },
        { label: "Checks malloc/realloc return for NULL", hit: false },
        { label: "Discusses ownership / who frees", hit: false },
        { label: "Mentions amortised O(1) push", hit: false },
      ],
      gaps: [
        { label: "Did not handle allocation failure", kind: "gap" },
        { label: "No mention of zeroing pointer after free", kind: "gap" },
        { label: "Implied realloc never moves the buffer", kind: "misconception" },
      ],
      scores: { knowledge: 60, delivery: 72, relevancy: 65, termMatch: 55 },
    },
    5: {
      text: "What are common pitfalls when working with arrays and pointers in C?",
      transcript:
        "Off-by-one errors, going past the end of the array. Also forgetting that array name decays to a pointer when you pass it to a function, so sizeof gives you the pointer size instead of the array size.",
      modelAnswer:
        "Top pitfalls: (1) array-to-pointer decay losing length information across function calls — pass length explicitly; (2) off-by-one on the upper bound (use < length, not <=); (3) reading/writing one past the end (undefined behaviour); (4) assuming sizeof(arr) inside a function gives array size; (5) pointer arithmetic on void* or across unrelated allocations.",
      points: [
        { label: "Mentions array-to-pointer decay", hit: true },
        { label: "Mentions off-by-one on bounds", hit: true },
        { label: "Notes sizeof inside function returns pointer size", hit: true },
        { label: "Calls out undefined behaviour on out-of-bounds access", hit: false },
        { label: "Warns against pointer arithmetic across allocations", hit: false },
      ],
      gaps: [
        { label: "Did not label out-of-bounds access as undefined behaviour", kind: "gap" },
        { label: "Skipped pointer arithmetic across unrelated buffers", kind: "gap" },
      ],
      scores: { knowledge: 78, delivery: 75, relevancy: 82, termMatch: 70 },
    },
    6: {
      text: "Walk me through how function calls and the call stack work in C, under the hood.",
      transcript:
        "When you call a function, the arguments and return address get pushed on the stack. The function uses local variables there too. When it returns, the stack pointer goes back. That's why recursion can blow the stack.",
      modelAnswer:
        "On call, the caller (or callee, per ABI) sets up an activation record / stack frame containing return address, saved frame pointer, arguments not in registers, and locals. The CPU jumps to the function; on return, the frame is popped and execution resumes after the call site. Deep or unbounded recursion overflows the stack because each frame consumes contiguous stack memory.",
      points: [
        { label: "Mentions stack frame / activation record", hit: true },
        { label: "Names return address being saved", hit: true },
        { label: "Notes arguments may pass in registers per ABI", hit: false },
        { label: "Explains stack overflow from deep recursion", hit: true },
        { label: "Mentions caller vs callee saved registers", hit: false },
      ],
      gaps: [
        { label: "Did not mention calling convention / ABI register passing", kind: "gap" },
        { label: "Said all arguments are always pushed on the stack", kind: "misconception" },
      ],
      scores: { knowledge: 70, delivery: 68, relevancy: 72, termMatch: 65 },
    },
    7: {
      text: "When would you NOT use recursion in C? Give a concrete example.",
      transcript:
        "If the recursion is really deep you shouldn't, because of stack overflow. Like computing factorial of a million would crash. You'd use a loop instead.",
      modelAnswer:
        "Avoid recursion when depth is unbounded or large relative to the stack (typically a few MB), when the compiler cannot apply tail-call optimisation (C compilers don't guarantee it), or when each frame is heavy. Example: traversing a linked list of a million nodes recursively will stack-overflow; an iterative loop runs in O(1) stack space.",
      points: [
        { label: "Identifies stack-overflow risk on deep recursion", hit: true },
        { label: "Gives a concrete example (large list / large n)", hit: true },
        { label: "Mentions C does not guarantee tail-call optimisation", hit: false },
        { label: "Recommends iterative alternative", hit: true },
      ],
      gaps: [
        { label: "Did not mention lack of guaranteed TCO in C", kind: "gap" },
        { label: "Implied modern compilers always optimise tail calls", kind: "misconception" },
      ],
      scores: { knowledge: 72, delivery: 80, relevancy: 75, termMatch: 68 },
    },
    8: {
      text: "Optimise a naive string-copy implementation step by step.",
      transcript:
        "The naive version is a while loop copying char by char until the null terminator. To optimise you could copy a word at a time, like 4 or 8 bytes. You have to be careful about alignment and the trailing bytes.",
      modelAnswer:
        "Start from while (*d++ = *s++); — correct but byte-at-a-time. Step 1: align both pointers to a word boundary. Step 2: copy word-at-a-time using a has-zero-byte bit trick to detect the terminator. Step 3: handle the tail bytes. Step 4: on modern CPUs, prefer the libc implementation (often SIMD). Always benchmark — naive code is fine for short strings.",
      points: [
        { label: "Starts from the canonical naive implementation", hit: true },
        { label: "Moves to word-at-a-time copy", hit: true },
        { label: "Addresses alignment of source and destination", hit: true },
        { label: "Mentions has-zero-byte bit trick", hit: false },
        { label: "Notes libc/SIMD likely beats hand-rolled code", hit: false },
      ],
      gaps: [
        { label: "Did not mention has-zero-byte detection trick", kind: "gap" },
        { label: "Skipped 'measure before optimising' guidance", kind: "gap" },
      ],
      scores: { knowledge: 68, delivery: 74, relevancy: 70, termMatch: 62 },
    },
    9: {
      text: "How does shared mutable state in C interact with concurrency?",
      transcript:
        "If two threads write to the same variable you get a race condition. You should use a mutex. Volatile makes it safe... I think. Or maybe atomic.",
      modelAnswer:
        "Concurrent unsynchronised access to shared mutable state where at least one is a write is a data race — undefined behaviour in C11. Use mutexes (pthread_mutex_t) for critical sections, or _Atomic / <stdatomic.h> for lock-free single-word updates. volatile prevents compiler caching but does NOT provide atomicity or memory ordering between threads.",
      points: [
        { label: "Identifies data race as undefined behaviour", hit: false },
        { label: "Mentions mutex for critical sections", hit: true },
        { label: "Mentions <stdatomic.h> / _Atomic", hit: true },
        { label: "Correctly distinguishes volatile from atomic", hit: false },
        { label: "Mentions memory ordering / fences", hit: false },
      ],
      gaps: [
        { label: "Did not call data race undefined behaviour", kind: "gap" },
        { label: "Skipped memory ordering / acquire-release semantics", kind: "gap" },
        { label: "Said volatile is sufficient for thread safety", kind: "misconception" },
      ],
      scores: { knowledge: 50, delivery: 65, relevancy: 55, termMatch: 45 },
    },
  },
};

export function getAssessmentQuestions(assessmentId: string): QuestionReview[] {
  const a = ASSESSMENTS.find((x) => x.id === assessmentId);
  const seed = hashStr(assessmentId + "q");
  const r = seededRand(seed);
  const topics = subjectTopics(a?.subjectId ?? "");

  return Array.from({ length: 10 }, (_, i) => {
    const topic = topics[i % topics.length] ?? "the topic";
    const template = SAMPLE_QUESTION_TEMPLATES[i % SAMPLE_QUESTION_TEMPLATES.length];
    const text = template.replace("{topic}", topic);
    const difficulty = pick(DIFFICULTIES, r);
    const total = 4 + Math.floor(r() * 2); // 4 or 5
    const hit = Math.floor(r() * (total + 1));
    const points = Array.from({ length: total }, (_, j) => ({
      label: `Key point ${j + 1} about ${topic}`,
      hit: j < hit,
    }));

    const gaps: QuestionReview["gaps"] = [];
    if (hit < total) {
      gaps.push({
        label: `Missed: ${points[hit]?.label.toLowerCase() ?? "core idea"}`,
        kind: "gap",
      });
    }
    if (r() < 0.4) {
      gaps.push({
        label: `Misstated the relationship between ${topic} and complexity`,
        kind: "misconception",
      });
    }

    const ratio = total > 0 ? hit / total : 0;
    const correctness: QuestionReview["correctness"] =
      ratio >= 0.8 ? "correct" : ratio >= 0.4 ? "partial" : "incorrect";
    const confRoll = r();
    const statedConfidence: QuestionReview["statedConfidence"] =
      confRoll < 0.34 ? "Low" : confRoll < 0.67 ? "Medium" : "High";

    const curated = CURATED_QUESTIONS[assessmentId]?.[i];
    const finalPoints = curated ? curated.points : points;
    const finalHit = curated ? curated.points.filter((p) => p.hit).length : hit;
    const finalTotal = curated ? curated.points.length : total;
    const finalGaps = curated ? curated.gaps : gaps;
    const finalRatio = finalTotal > 0 ? finalHit / finalTotal : 0;
    const finalCorrectness: QuestionReview["correctness"] =
      finalRatio >= 0.8 ? "correct" : finalRatio >= 0.4 ? "partial" : "incorrect";

    return {
      index: i,
      text: curated?.text ?? text,
      subSkillTag: topic,
      difficulty,
      transcript:
        curated?.transcript ??
        `So, ${topic.toLowerCase()} is basically when you... uh... use it for solving problems. ` +
          `I think the main idea is that it works by, like, breaking things down. ` +
          `For example, if you had a list, you'd just iterate and apply the logic.`,
      modelAnswer:
        curated?.modelAnswer ??
        `${topic} is best understood as a technique that ${
          difficulty === "Hard" ? "trades memory for time" : "structures the problem"
        }. ` +
          `Start by stating the definition, then give a 2-line example, then mention complexity (typically O(n log n) for the common case), ` +
          `and close with one trade-off such as space overhead or sensitivity to input order.`,
      coverage: { hit: finalHit, total: finalTotal, points: finalPoints },
      gaps: finalGaps,
      videoUrl:
        "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
      correctness: curated ? finalCorrectness : correctness,
      statedConfidence,
      knowledgeScore:
        curated?.scores?.knowledge ??
        clamp(finalRatio * 100 + (r() * 14 - 7)),
      deliveryScore: curated?.scores?.delivery ?? clamp(50 + r() * 45),
      relevancyScore:
        curated?.scores?.relevancy ??
        clamp(finalRatio * 100 + (r() * 18 - 6)),
      termMatchScore:
        curated?.scores?.termMatch ??
        clamp(finalRatio * 100 - 8 + (r() * 16 - 8)),
      bloomLevel: BLOOMS[Math.min(BLOOMS.length - 1, Math.floor((finalHit / finalTotal) * BLOOMS.length))],
    };
  });
}

// ---------- Subject-level rollup ----------

export type SubjectRollup = {
  subjectId: string;
  name: string;
  description: string;
  assessmentsCompleted: number;
  totalAssessments: number;
  avgKnowledge: number;
  avgDelivery: number;
  lastAttempt: string;
};

export function getSubjectRollups(): SubjectRollup[] {
  return SUBJECTS.map((s) => {
    const subjectAssessments = ASSESSMENTS.filter((a) => a.subjectId === s.id);
    const completed = subjectAssessments.filter((a) => a.status === "completed");
    const summaries = completed.map((a) => getAssessmentSummary(a.id));
    const avgK =
      summaries.length > 0
        ? Math.round(summaries.reduce((sum, x) => sum + x.knowledge.score, 0) / summaries.length)
        : 0;
    const avgD =
      summaries.length > 0
        ? Math.round(summaries.reduce((sum, x) => sum + x.delivery.score, 0) / summaries.length)
        : 0;
    return {
      subjectId: s.id,
      name: s.name,
      description: s.description,
      assessmentsCompleted: completed.length,
      totalAssessments: subjectAssessments.length,
      avgKnowledge: avgK,
      avgDelivery: avgD,
      lastAttempt: completed[0]?.deadline.split(",")[0] ?? "—",
    };
  });
}

export function getSubjectAssessments(subjectId: string) {
  return ASSESSMENTS.filter((a) => a.subjectId === subjectId);
}

// ---------- Practice rollups (subject / chapter) ----------

export type ChapterPracticeRollup = {
  chapterId: string;
  name: string;
  description: string;
  topics: { id: string; name: string; score: number }[];
  attempted: number;
  total: number;
  avgScore: number;
  isComplete: boolean;
};

export type SubjectPracticeRollup = {
  subjectId: string;
  name: string;
  description: string;
  totalChapters: number;
  completedChapters: number;
  totalTopics: number;
  attemptedTopics: number;
  avgScore: number;
  strongCount: number;
  weakCount: number;
  chapters: ChapterPracticeRollup[];
};

export function getSubjectPracticeRollup(
  subjectId: string,
): SubjectPracticeRollup | null {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  if (!subject) return null;

  const chapters: ChapterPracticeRollup[] = subject.chapters.map((c) => {
    const attemptedTopics = c.topics.filter((t) => t.score > 0);
    const avg =
      attemptedTopics.length > 0
        ? Math.round(
            attemptedTopics.reduce((s, t) => s + t.score, 0) /
              attemptedTopics.length,
          )
        : 0;
    return {
      chapterId: c.id,
      name: c.name,
      description: c.description,
      topics: c.topics.map((t) => ({ id: t.id, name: t.name, score: t.score })),
      attempted: attemptedTopics.length,
      total: c.topics.length,
      avgScore: avg,
      isComplete: c.topics.length > 0 && attemptedTopics.length === c.topics.length,
    };
  });

  const allTopics = chapters.flatMap((c) => c.topics);
  const attempted = allTopics.filter((t) => t.score > 0);
  const avgScore =
    attempted.length > 0
      ? Math.round(attempted.reduce((s, t) => s + t.score, 0) / attempted.length)
      : 0;

  return {
    subjectId,
    name: subject.name,
    description: subject.description,
    totalChapters: chapters.length,
    completedChapters: chapters.filter((c) => c.isComplete).length,
    totalTopics: allTopics.length,
    attemptedTopics: attempted.length,
    avgScore,
    strongCount: attempted.filter((t) => t.score >= 70).length,
    weakCount: attempted.filter((t) => t.score < 45).length,
    chapters,
  };
}

export function getSubjectPracticeRollups(): SubjectPracticeRollup[] {
  return SUBJECTS.map((s) => getSubjectPracticeRollup(s.id)!).filter(Boolean);
}

// ---------- Subject-level Bloom's Taxonomy radar ----------

type SubjectBloomAxis = Exclude<QuestionReview["bloomLevel"], "Create">;

const BLOOM_AXES: SubjectBloomAxis[] = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
];

const BLOOM_TARGETS: Record<SubjectBloomAxis, number> = {
  Remember: 80,
  Understand: 70,
  Apply: 80,
  Analyze: 65,
  Evaluate: 60,
};

const BLOOM_OVERRIDES: Record<string, Partial<Record<SubjectBloomAxis, number>>> = {
  "c-programming": {
    Remember: 72,
    Understand: 62,
    Apply: 58,
    Analyze: 45,
    Evaluate: 38,
  },
};

export function getSubjectBloomRadar(
  subjectId: string,
): { axis: SubjectBloomAxis; value: number; target: number }[] {
  const completed = ASSESSMENTS.filter(
    (a) => a.subjectId === subjectId && a.status === "completed",
  );
  const buckets = new Map<SubjectBloomAxis, { sum: number; count: number }>();
  BLOOM_AXES.forEach((b) => buckets.set(b, { sum: 0, count: 0 }));

  for (const a of completed) {
    const qs = getAssessmentQuestions(a.id);
    for (const q of qs) {
      if (q.bloomLevel === "Create") continue;
      const pct = q.coverage.total > 0 ? (q.coverage.hit / q.coverage.total) * 100 : 0;
      const b = buckets.get(q.bloomLevel)!;
      b.sum += pct;
      b.count += 1;
    }
  }

  const override = BLOOM_OVERRIDES[subjectId];
  return BLOOM_AXES.map((axis) => {
    const b = buckets.get(axis)!;
    const aggregated = b.count === 0 ? 0 : Math.round(b.sum / b.count);
    const value =
      override && completed.length > 0 && override[axis] != null
        ? override[axis]!
        : aggregated;
    return { axis, value, target: BLOOM_TARGETS[axis] };
  });
}

// ---------- Topic-level practice report ----------

export type TopicPracticeReport = {
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  attempted: boolean;
  latestScore: number;
  bestScore: number;
  attempts: number;
  avgTimePerQ: number; // seconds
  trend: { attempt: number; score: number }[];
  accuracyByDifficulty: { difficulty: "Easy" | "Medium" | "Hard"; pct: number }[];
  bloom: { axis: SubjectBloomAxis; value: number; target: number }[];
  strengths: string[];
  weaknesses: string[];
  narrative: string;
};

export function getTopicPracticeReport(
  subjectId: string,
  topicId: string,
): TopicPracticeReport | null {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  if (!subject) return null;
  let chapterName = "";
  let chapterId = "";
  let topicName = "";
  let topicScore = -1;
  for (const c of subject.chapters) {
    const t = c.topics.find((x) => x.id === topicId);
    if (t) {
      chapterName = c.name;
      chapterId = c.id;
      topicName = t.name;
      topicScore = t.score;
      break;
    }
  }
  if (topicScore < 0) return null;

  if (topicScore === 0) {
    return {
      subjectId,
      subjectName: subject.name,
      chapterId,
      chapterName,
      topicId,
      topicName,
      attempted: false,
      latestScore: 0,
      bestScore: 0,
      attempts: 0,
      avgTimePerQ: 0,
      trend: [],
      accuracyByDifficulty: [],
      bloom: [],
      strengths: [],
      weaknesses: [],
      narrative: "",
    };
  }

  const r = seededRand(hashStr(topicId));
  const attempts = 3 + Math.floor(r() * 6);
  const latest = topicScore;
  const trend = Array.from({ length: attempts }, (_, i) => {
    // ramp up toward latest with some noise
    const ramp = topicScore * (0.6 + (i / Math.max(attempts - 1, 1)) * 0.4);
    return { attempt: i + 1, score: clamp(ramp + (r() * 18 - 9)) };
  });
  // ensure last attempt reflects latest
  trend[trend.length - 1].score = latest;
  const best = Math.max(...trend.map((t) => t.score));
  const avgTimePerQ = Math.round(40 + r() * 80);

  const accuracyByDifficulty: TopicPracticeReport["accuracyByDifficulty"] = [
    { difficulty: "Easy", pct: clamp(latest + 12 + (r() * 8 - 4)) },
    { difficulty: "Medium", pct: clamp(latest + (r() * 10 - 5)) },
    { difficulty: "Hard", pct: clamp(latest - 18 + (r() * 10 - 5)) },
  ];

  const bloom = BLOOM_AXES.map((axis, i) => {
    const dropoff = i * 6;
    return {
      axis,
      value: clamp(latest - dropoff + (r() * 12 - 6)),
      target: BLOOM_TARGETS[axis],
    };
  });

  const bloomSorted = [...bloom].sort((a, b) => b.value - a.value);
  const strengths = bloomSorted.slice(0, 2).map(
    (b) => `${b.axis}-level questions (${b.value}%)`,
  );
  strengths.push(
    accuracyByDifficulty[0].pct >= 70
      ? `Easy variants are reliable (${accuracyByDifficulty[0].pct}%)`
      : `Steady output across ${attempts} attempts`,
  );

  const weakBloom = bloomSorted[bloomSorted.length - 1];
  const weaknesses = [
    `${weakBloom.axis}-level questions are slipping (${weakBloom.value}%)`,
    `Hard variants drop to ${accuracyByDifficulty[2].pct}%`,
    avgTimePerQ > 90
      ? `Average ${avgTimePerQ}s per question — pace is slow`
      : `Edge cases of ${topicName.toLowerCase()} cost points`,
  ];

  const narrative =
    latest >= 70
      ? `Strong handle on ${topicName.toLowerCase()}. Focus on Hard variants and higher Bloom levels to push above ${latest + 8}%.`
      : latest >= 45
        ? `You're developing — core ideas land, but Hard variants and ${weakBloom.axis.toLowerCase()}-level questions still cost points.`
        : `Early stage on ${topicName.toLowerCase()}. Re-anchor the fundamentals before retrying Hard variants.`;

  return {
    subjectId,
    subjectName: subject.name,
    chapterId,
    chapterName,
    topicId,
    topicName,
    attempted: true,
    latestScore: latest,
    bestScore: best,
    attempts,
    avgTimePerQ,
    trend,
    accuracyByDifficulty,
    bloom,
    strengths,
    weaknesses,
    narrative,
  };
}

// ---------- Assessments grouped by topic ----------

export type TopicAssessmentEntry = {
  topicId: string;
  topicName: string;
  chapterId: string;
  chapterName: string;
  assessments: import("../mock-data").Assessment[];
  completed: number;
  total: number;
  avgScore: number;
  bestScore: number;
  lastAttempt: string;
};

function buildSyntheticAssessment(
  subjectId: string,
  subjectName: string,
  topicId: string,
  topicName: string,
  round: 1 | 2,
  baseScore: number,
  r: () => number,
): import("../mock-data").Assessment {
  const id = `as-${subjectId}-${topicId}-r${round}`;
  const scorePct = clamp(baseScore + (r() * 16 - 8));
  return {
    id,
    subject: subjectName,
    subjectId,
    round,
    description: `Round ${round} assessment focused on ${topicName}. Mix of recall, application, and analysis questions.`,
    durationLabel: "10 Minutes",
    views: 200 + Math.floor(r() * 800),
    deadline: "Apr 19, 2026, 11:59 PM",
    closeDate: "Apr 19, 2026, 11:59 PM",
    status: "completed",
    scorePct,
  };
}

export function getAssessmentsByTopic(subjectId: string): TopicAssessmentEntry[] {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  if (!subject) return [];
  const realAssessments = ASSESSMENTS.filter((a) => a.subjectId === subjectId);

  const entries: TopicAssessmentEntry[] = [];
  let realIndex = 0;
  for (const chapter of subject.chapters) {
    for (const topic of chapter.topics) {
      const r = seededRand(hashStr(`${subjectId}:${topic.id}`));
      const count = topic.score === 0 ? 1 : 1 + Math.floor(r() * 2); // 1–2
      const list: import("../mock-data").Assessment[] = [];

      // First, give this topic any leftover real assessment so they remain reachable
      if (realIndex < realAssessments.length) {
        list.push(realAssessments[realIndex]);
        realIndex += 1;
      }

      for (let i = list.length; i < count; i++) {
        const base = topic.score > 0 ? topic.score : 35 + Math.floor(r() * 30);
        list.push(
          buildSyntheticAssessment(
            subjectId,
            subject.name,
            topic.id,
            topic.name,
            (i + 1) as 1 | 2,
            base,
            r,
          ),
        );
      }

      const completed = list.filter((a) => a.status === "completed");
      const scores = completed
        .map((a) => a.scorePct ?? 0)
        .filter((n) => n > 0);
      const avgScore = scores.length
        ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length)
        : 0;
      const bestScore = scores.length ? Math.max(...scores) : 0;

      entries.push({
        topicId: topic.id,
        topicName: topic.name,
        chapterId: chapter.id,
        chapterName: chapter.name,
        assessments: list,
        completed: completed.length,
        total: list.length,
        avgScore,
        bestScore,
        lastAttempt: completed[0]?.deadline.split(",")[0] ?? "—",
      });
    }
  }
  return entries;
}

export function getTopicAssessmentEntry(
  subjectId: string,
  topicId: string,
): TopicAssessmentEntry | null {
  return getAssessmentsByTopic(subjectId).find((e) => e.topicId === topicId) ?? null;
}

export function findAssessmentTopic(
  subjectId: string,
  assessmentId: string,
): TopicAssessmentEntry | null {
  return (
    getAssessmentsByTopic(subjectId).find((e) =>
      e.assessments.some((a) => a.id === assessmentId),
    ) ?? null
  );
}

export function findAssessment(
  subjectId: string,
  assessmentId: string,
): import("../mock-data").Assessment | undefined {
  const real = ASSESSMENTS.find((a) => a.id === assessmentId);
  if (real) return real;
  const entries = getAssessmentsByTopic(subjectId);
  for (const e of entries) {
    const a = e.assessments.find((x) => x.id === assessmentId);
    if (a) return a;
  }
  return undefined;
}
