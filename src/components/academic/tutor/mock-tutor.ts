import {
  getAcademicSubjectDetail,
  type LearningItem,
  type LearningResourceType,
} from "@/components/academic/subject-detail";
import { getAcademicBloomRadar, type BloomAxis } from "@/components/academic/bloom-data";

export type TutorMode = "learn" | "doubt" | "practice" | "walkthrough";

export const TUTOR_MODES: { key: TutorMode; label: string; hint: string }[] = [
  { key: "learn", label: "Learn", hint: "Learn a concept step-by-step" },
  { key: "doubt", label: "Doubt", hint: "Talk through a specific confusion" },
  {
    key: "practice",
    label: "Custom practice",
    hint: "Auto-build a practice test for this topic",
  },
  { key: "walkthrough", label: "Walk-through", hint: "Guided study session" },
];

export type TutorContext = {
  subjectId?: string;
  subjectName?: string;
  chapterId?: string;
  chapterName?: string;
  topicId?: string;
  topicName?: string;
  questionId?: string;
  questionText?: string;
  materialId?: string;
  materialTitle?: string;
  materialType?: "pdf" | "youtube" | "video" | "ppt" | "image";
  selection?: string;
  timestamp?: number;
  /** Page or slide the question came from. */
  page?: number;
  /** Human-readable region of a page the student drew a box around. */
  region?: string;
  /** Interactive lesson the student is reading (Learn tab). */
  lessonId?: string;
  lessonTitle?: string;
  /** Lesson section the question/selection came from. */
  sectionTitle?: string;
  /** Flattened lesson body text used as grounding for the live tutor. */
  lessonText?: string;
  /** Title of the hands-on "Try it" activity the question came from. */
  activityTitle?: string;
  /** Live plain-text snapshot of what that activity is showing right now. */
  activityState?: string;
};

export type BtlLevel =
  | "Remember"
  | "Understand"
  | "Apply"
  | "Analyze"
  | "Evaluate"
  | "Create";

export const ALL_BTL_LEVELS: BtlLevel[] = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
  "Create",
];

export type AutoPracticeConfig = {
  subjectId: string;
  subjectName?: string;
  chapterId?: string;
  chapterName?: string;
  topicIds?: string[];
  topicName?: string;
  btlLevels: BtlLevel[];
  numQuestions: number;
  difficulty: "Easy" | "Mixed" | "Hard" | "Mixed-all";
  timeLimitMin: number;
  rationale: string;
};

export function buildAutoPracticeConfig(
  ctx: TutorContext,
  seed = 0,
): AutoPracticeConfig | null {
  if (!ctx.subjectId) return null;
  const detail = getAcademicSubjectDetail(ctx.subjectId);
  if (!detail) return null;

  let chapterId = ctx.chapterId;
  let chapterName = ctx.chapterName;
  let topicIds: string[] | undefined;
  const topicName = ctx.topicName;
  const reasons: string[] = [];

  if (ctx.topicId) {
    topicIds = [ctx.topicId];
    if (!chapterId) {
      const parent = detail.chapters.find((c) =>
        c.topics.some((t) => t.id === ctx.topicId),
      );
      if (parent) {
        chapterId = parent.id;
        chapterName = parent.name;
      }
    }
    reasons.push(`Focused on "${topicName ?? "this topic"}"`);
  } else if (chapterId) {
    reasons.push(`Scoped to "${chapterName ?? "this chapter"}"`);
  } else {
    const attempted = detail.chapters.filter((c) => c.avgScore > 0);
    const weakest =
      [...attempted].sort((a, b) => a.avgScore - b.avgScore)[0] ??
      detail.chapters[0];
    if (weakest) {
      chapterId = weakest.id;
      chapterName = weakest.name;
      reasons.push(
        weakest.avgScore > 0
          ? `Weakest chapter is "${weakest.name}" at ${weakest.avgScore}%`
          : `Starting with "${weakest.name}"`,
      );
    }
  }

  const bloom = getAcademicBloomRadar(ctx.subjectId);
  const sorted = [...bloom].sort(
    (a, b) => a.value - a.target - (b.value - b.target),
  );
  const pick = sorted[seed % sorted.length] ?? sorted[0];
  const btlLevels: BtlLevel[] = pick ? [pick.axis as BtlLevel] : ["Apply"];
  if (pick) {
    reasons.push(
      `Bloom tier ${pick.axis} at ${pick.value}% vs target ${pick.target}%`,
    );
  }

  const sizes = [5, 8, 10];
  const diffs: AutoPracticeConfig["difficulty"][] = ["Mixed", "Hard", "Mixed-all"];
  const times = [10, 15, 20];

  return {
    subjectId: ctx.subjectId,
    subjectName: ctx.subjectName ?? detail.subject.name,
    chapterId,
    chapterName,
    topicIds,
    topicName,
    btlLevels,
    numQuestions: sizes[seed % sizes.length],
    difficulty: diffs[seed % diffs.length],
    timeLimitMin: times[seed % times.length],
    rationale: reasons.join(" · "),
  };
}

export function describePracticeConfig(cfg: AutoPracticeConfig): string {
  const scope = cfg.topicName
    ? `topic "${cfg.topicName}"`
    : cfg.chapterName
      ? `chapter "${cfg.chapterName}"`
      : cfg.subjectName ?? "your subject";
  const tier = cfg.btlLevels[0] ?? "Apply";
  return `I've set up a **${cfg.numQuestions}-question ${cfg.difficulty === "Mixed-all" ? "mixed" : cfg.difficulty.toLowerCase()}** test on ${scope} at the **${tier}** Bloom tier (${cfg.timeLimitMin} min).\n\n**Why this setup**\n${cfg.rationale}\n\nHit **Launch practice** to jump into the runner, or **Tune settings** to tweak first.`;
}

// ─── Conversational flow engine ──────────────────────────────────────

export type TutorTurn = { role: "user" | "assistant"; content: string };

export type TutorReply = {
  content: string;
  suggestions: string[];
  awaitingConfirm?: boolean;
  practice?: AutoPracticeConfig;
  materials?: LearningItem[];
};

function scopeLabel(ctx: TutorContext): string {
  return (
    ctx.topicName ??
    ctx.chapterName ??
    ctx.subjectName ??
    "this topic"
  );
}

export function pickScopedMaterials(
  ctx: TutorContext,
  limit = 3,
): LearningItem[] {
  if (!ctx.subjectId) return [];
  const detail = getAcademicSubjectDetail(ctx.subjectId);
  if (!detail) return [];
  const all = detail.learningItems;
  const byTopic = ctx.topicId ? all.filter((i) => i.topicId === ctx.topicId) : [];
  const byChapter = ctx.chapterId
    ? all.filter((i) => i.chapterId === ctx.chapterId)
    : [];
  const seen = new Set<string>();
  const out: LearningItem[] = [];
  for (const bucket of [byTopic, byChapter, all]) {
    for (const it of bucket) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

function biasMaterialsByFormat(
  items: LearningItem[],
  format: "video" | "notes" | "mixed",
): LearningItem[] {
  const rank = (t: LearningResourceType) => {
    if (format === "video") return t === "youtube" || t === "video" ? 0 : 1;
    if (format === "notes") return t === "pdf" || t === "ppt" ? 0 : 1;
    return 0;
  };
  return [...items].sort((a, b) => rank(a.type) - rank(b.type));
}

function referenceMaterials(ctx: TutorContext, limit = 2): LearningItem[] {
  return pickScopedMaterials(ctx, 6)
    .filter((i) => i.type === "pdf" || i.type === "ppt")
    .slice(0, limit);
}

function isAffirmative(t: string): boolean {
  return /\b(yes|yep|yeah|sure|ok(ay)?|got it|understood|clear|makes sense|ready|start|go|continue|next)\b/i.test(
    t,
  );
}

function isNegative(t: string): boolean {
  return /\b(no|nope|not really|confused|stuck|unclear|don'?t|dont|didn'?t|didnt|lost|help)\b/i.test(
    t,
  );
}

function assistantTurnCount(history: TutorTurn[]): number {
  return history.filter((t) => t.role === "assistant").length;
}

// ── LEARN flow ──
function learnFlow(
  ctx: TutorContext,
  history: TutorTurn[],
  userInput: string,
): TutorReply {
  const topic = scopeLabel(ctx);
  const step = assistantTurnCount(history); // 0 = intro, 1 = teach1, 2 = teach2, 3 = confirm, 4 = done

  if (step === 0) {
    const materials = pickScopedMaterials(ctx, 3);
    const materialsNote = materials.length
      ? `\n\nI've pulled a few materials for **${topic}** — open any of them and I'll follow along.`
      : "";
    return {
      content: `Great — let's learn **${topic}** together. I'll go step-by-step and check in as we go.${materialsNote}\n\n**Quick question first:** how familiar are you with ${topic} already?\n\n- Totally new — start from scratch\n- I know the basics — go deeper\n- I've studied it — help me review`,
      suggestions: ["Totally new", "I know the basics", "Just help me review"],
      materials: materials.length ? materials : undefined,
    };
  }

  if (step === 1) {
    const level = /new|scratch/i.test(userInput)
      ? "from scratch"
      : /review/i.test(userInput)
        ? "as a review"
        : "at an intermediate level";
    return {
      content: `Perfect — I'll pitch this ${level}.\n\n**Block 1 · The core idea**\n${topic} is really about three moving parts that fit together: what goes in, what transforms it, and what comes out. Once you can name those three for any problem, the rest is pattern recognition.\n\n**Your turn:** in your own words, what do you think the "input" is when we're talking about ${topic}? Even a rough guess is fine.`,
      suggestions: [
        "I'm not sure — give me a hint",
        "Let me try a guess",
        "Skip ahead to the next block",
      ],
    };
  }

  if (step === 2) {
    return {
      content: `Nice — you're on the right track.\n\n**Block 2 · Why it matters**\nThe reason ${topic} shows up so often is that the same three-part shape repeats across chapters. Once you see it once, you can port it to new problems without re-learning the theory.\n\n**Mini-check:** can you think of one place *outside* this chapter where you've seen the same shape? If nothing comes to mind, just say "no" and I'll give you one.`,
      suggestions: [
        "I can think of one",
        "No — give me an example",
        "Move on to the next block",
      ],
    };
  }

  if (step === 3) {
    return {
      content: `Good. Here's an example that ties it together:\n\n> Take a small real problem, identify the three parts, apply the transform, and check whether the output makes sense. That loop is 80% of what you'll be asked to do.\n\n**Did that click?** If yes, I'll wrap up and suggest what to do next. If not, tell me which part felt fuzzy and I'll re-teach it.`,
      suggestions: ["Yes, got it", "Still confused about the transform", "Re-explain block 1"],
      awaitingConfirm: true,
    };
  }

  // step >= 4 — confirm branch
  if (isNegative(userInput)) {
    return {
      content: `No worries — let's slow down. Which part is fuzzy: the **inputs**, the **transform**, or the **output**? I'll re-teach just that piece with a simpler example.`,
      suggestions: ["Inputs", "Transform", "Output"],
    };
  }

  return {
    content: `Awesome — you've got the shape of **${topic}**. 🎯\n\n**What's next?**\n- Lock it in with a short practice check\n- Move to the next topic in this chapter\n- Ask a follow-up doubt`,
    suggestions: [
      `Build me a quick practice on ${topic}`,
      "What should I learn next?",
      "I have a follow-up doubt",
    ],
  };
}

// ── DOUBT flow ──
function doubtFlow(
  ctx: TutorContext,
  history: TutorTurn[],
  userInput: string,
): TutorReply {
  const topic = scopeLabel(ctx);
  const step = assistantTurnCount(history);

  if (step === 0) {
    return {
      content: `Happy to help clear this up. Doubts about **${topic}** are super common — let's untangle it together.\n\n**First, can you tell me the doubt in your own words?** Even a rough sentence works. If you have the exact question, paste it here.`,
      suggestions: [
        `I don't understand the main idea of ${topic}`,
        "I'm stuck on a specific step",
        "The formula doesn't make sense to me",
      ],
    };
  }

  if (step === 1) {
    return {
      content: `Got it. Before I answer — one quick clarifier so I aim at the right thing:\n\n**Is the confusion more about *why* it works, or *how* to actually apply it?**\n\nThat changes whether I lean on intuition or on a worked step-by-step.`,
      suggestions: ["More about why", "More about how", "Honestly, both"],
    };
  }

  if (step === 2) {
    const angle = /why/i.test(userInput)
      ? "intuition first"
      : /how/i.test(userInput)
        ? "a worked example"
        : "intuition, then a worked example";
    const refs = referenceMaterials(ctx, 2);
    const refsNote = refs.length
      ? `\n\nRelated reading you can pull up while we talk — open any of these and I'll narrow in on what you highlight.`
      : "";
    return {
      content: `Perfect — I'll lead with ${angle}.\n\n**Here's the way I'd think about it:**\n1. Restate what's being asked in plain words.\n2. Spot which pattern from ${topic} it fits.\n3. Apply the technique step-by-step, showing each line of reasoning.\n4. Sanity-check the answer — units, magnitude, edge cases.\n\nThe piece students usually skip is step 1. Once that's crisp, the rest almost writes itself.${refsNote}\n\n**Does this resolve your doubt, or should I go deeper on any step?**`,
      suggestions: ["Yes, that resolves it", "Go deeper on step 2", "Show me a worked example"],
      awaitingConfirm: true,
      materials: refs.length ? refs : undefined,
    };
  }

  if (isNegative(userInput)) {
    return {
      content: `No worries — let's zoom in. Tell me which step you'd like me to slow down on (1, 2, 3, or 4), and I'll walk through it with a concrete example from ${topic}.`,
      suggestions: ["Step 1", "Step 2", "Step 3", "Step 4"],
    };
  }

  return {
    content: `Great — glad that landed. 🎯\n\nSince the doubt is cleared, here's what I'd do next:\n- Try 2-3 quick practice questions to lock it in\n- Look at a related concept in ${topic}\n- Ask another doubt`,
    suggestions: [
      `Practice questions on ${topic}`,
      "Related concept I should know",
      "I have another doubt",
    ],
  };
}

// ── PRACTICE flow ──
function practiceFlow(
  ctx: TutorContext,
  history: TutorTurn[],
  userInput: string,
  seed: number,
): TutorReply {
  const topic = scopeLabel(ctx);
  const step = assistantTurnCount(history);

  if (step === 0) {
    return {
      content: `Let's build a custom practice test on **${topic}**. Two quick questions and I'll set it up:\n\n**1. What should we focus on?**`,
      suggestions: [
        `Stay on ${topic}`,
        "My weakest area in this chapter",
        "Mix across the whole chapter",
      ],
    };
  }

  if (step === 1) {
    return {
      content: `Got it. **2. What difficulty feels right?**\n\n- **Easy** — warm-up, build confidence\n- **Mixed** — balanced check\n- **Hard** — push me at the Analyze / Evaluate tier`,
      suggestions: ["Easy", "Mixed", "Hard"],
    };
  }

  // step >= 2 — build the test
  const cfg = buildAutoPracticeConfig(ctx, seed);
  if (!cfg) {
    return {
      content: `Pick a subject from the Scope selector and I'll build a custom practice test for you.`,
      suggestions: [],
    };
  }
  const bias = /hard/i.test(userInput)
    ? "leaned toward harder items"
    : /easy/i.test(userInput)
      ? "kept the difficulty gentle"
      : "kept a balanced mix";
  return {
    content: `Done — I've ${bias}.\n\n${describePracticeConfig(cfg)}`,
    suggestions: ["Regenerate with a different tier", "Make it shorter", "Add more Analyze questions"],
    practice: cfg,
  };
}

// ── WALKTHROUGH flow ──
function walkthroughFlow(
  ctx: TutorContext,
  history: TutorTurn[],
  userInput: string,
): TutorReply {
  const topic = scopeLabel(ctx);
  const step = assistantTurnCount(history);

  if (step === 0) {
    return {
      content: `I'll build you a guided walk-through for **${topic}**. Quick setup:\n\n**How long do you have right now?**`,
      suggestions: ["15 minutes", "30 minutes", "A full hour"],
    };
  }

  if (step === 1) {
    return {
      content: `Nice. **What format works best for you today?**\n\n- **Video-first** — I'll queue up the concept clip and pause for reflections\n- **Notes-first** — start with the PDF, then examples\n- **Mixed** — bounce between formats to keep it fresh`,
      suggestions: ["Video-first", "Notes-first", "Mixed"],
    };
  }

  if (step === 2) {
    const mins = /60|hour/i.test(userInput) ? 60 : /30/.test(userInput) ? 30 : 15;
    const format: "video" | "notes" | "mixed" = /video/i.test(userInput)
      ? "video"
      : /note|pdf/i.test(userInput)
        ? "notes"
        : "mixed";
    const materials = biasMaterialsByFormat(pickScopedMaterials(ctx, 4), format);
    return {
      content: `Here's your ${mins}-minute ${format} plan for **${topic}**:\n\n**Step 1 · Set the scene** (${Math.round(mins * 0.15)} min)\nSkim the intro. Focus on the "why", not the formulas.\n\n**Step 2 · Concept clip / core notes** (${Math.round(mins * 0.35)} min)\nPause after each example and predict the next step.\n\n**Step 3 · Worked examples** (${Math.round(mins * 0.3)} min)\nMirror these — they match assessment style.\n\n**Step 4 · Quick self-check** (${Math.round(mins * 0.2)} min)\nCome back and say "practice" and I'll build a 3-question check.\n\n**Ready to start?**`,
      suggestions: ["Yes, start Step 1", "Change the length", "Change the format"],
      awaitingConfirm: true,
      materials: materials.length ? materials : undefined,
    };
  }

  if (isNegative(userInput)) {
    return {
      content: `No problem — tell me what to adjust: **length**, **format**, or **scope**, and I'll rebuild the plan.`,
      suggestions: ["Change length", "Change format", "Change scope"],
    };
  }

  return {
    content: `Perfect — kicking off Step 1 now. When you're done with it, say "next" and I'll cue Step 2.\n\nWhile you're at it, I'm here for any doubts.`,
    suggestions: ["Next step", "I have a doubt", "Skip to practice"],
  };
}

export function nextTutorReply(args: {
  mode: TutorMode;
  ctx: TutorContext;
  history: TutorTurn[];
  userInput: string;
  seed?: number;
}): TutorReply {
  const { mode, ctx, history, userInput, seed = 0 } = args;

  // Explicit "show me the materials" intent — return a tile list regardless of step.
  if (/show\s+(me\s+)?(the\s+)?(materials|resources|notes|videos|pdfs?|slides|readings)/i.test(userInput)) {
    const materials = pickScopedMaterials(ctx, 4);
    const topic = scopeLabel(ctx);
    if (materials.length) {
      return {
        content: `Here are the materials I've got queued up for **${topic}** — open any of them and I'll follow along.`,
        suggestions: [
          "Summarise the first one",
          "Which should I read first?",
          `Build me a practice on ${topic}`,
        ],
        materials,
      };
    }
    return {
      content: `I don't see any materials attached to **${topic}** yet — pick a chapter or topic from the Scope selector and I'll pull them in.`,
      suggestions: [],
    };
  }

  // Attach material/selection prefix once at intro
  const prefix = (() => {
    if (assistantTurnCount(history) !== 0) return "";
    const parts: string[] = [];
    if (ctx.materialTitle) {
      const kindLabel =
        ctx.materialType === "youtube" || ctx.materialType === "video"
          ? "video"
          : ctx.materialType === "ppt"
            ? "deck"
            : ctx.materialType === "image"
              ? "diagram"
              : "document";
      const ts =
        typeof ctx.timestamp === "number"
          ? ` at ${Math.floor(ctx.timestamp / 60)}:${String(ctx.timestamp % 60).padStart(2, "0")}`
          : "";
      parts.push(`Looking at **${ctx.materialTitle}** (${kindLabel})${ts}.`);
    }
    if (ctx.selection) {
      const q =
        ctx.selection.length > 220
          ? `${ctx.selection.slice(0, 220)}…`
          : ctx.selection;
      parts.push(`You highlighted: *"${q}"*`);
    }
    return parts.length ? `${parts.join("\n\n")}\n\n` : "";
  })();

  const reply = (() => {
    switch (mode) {
      case "learn":
        return learnFlow(ctx, history, userInput);
      case "doubt":
        return doubtFlow(ctx, history, userInput);
      case "practice":
        return practiceFlow(ctx, history, userInput, seed);
      case "walkthrough":
        return walkthroughFlow(ctx, history, userInput);
    }
  })();

  return { ...reply, content: prefix + reply.content };
}

// Back-compat wrapper (used by any legacy caller — returns a single-turn reply).
export function mockTutorReply(
  mode: TutorMode,
  userInput: string,
  ctx: TutorContext,
): string {
  return nextTutorReply({ mode, ctx, history: [], userInput }).content;
}

export function buildOpeningPrompt(mode: TutorMode, ctx: TutorContext): string {
  const scope = ctx.topicName
    ? `topic "${ctx.topicName}"`
    : ctx.chapterName
      ? `chapter "${ctx.chapterName}"`
      : ctx.subjectName
        ? `subject "${ctx.subjectName}"`
        : "your current focus";
  switch (mode) {
    case "learn":
      return `Help me learn ${scope}.`;
    case "doubt":
      return `I have a doubt about ${scope}.`;
    case "practice":
      return `Build me a custom practice test on ${scope}.`;
    case "walkthrough":
      return `Walk me through ${scope}.`;
  }
}

export type { BloomAxis };
