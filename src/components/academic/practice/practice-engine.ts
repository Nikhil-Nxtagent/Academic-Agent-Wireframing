import { CURRENT_STUDENT_ID, generatePaper, usesGeneratedPaper } from "@/lib/ops/generate-paper";
import { filterPool, markingOf, shuffleModeOf } from "@/lib/ops/set-rules";
/**
 * Resolves a practice card into a concrete, playable question set.
 *
 * Priority:
 *  1. A published practice set configured in Operations Admin (subject → Practice sets),
 *     drawing questions from that subject's question bank.
 *  2. Deterministic demo questions (text, paragraph, image and video based) so every
 *     practice card is playable even before an admin configures the subject.
 */
import { DEFAULT_ADAPTIVE } from "./adaptive-engine";
import type { AcademicOverrideSubject } from "@/data/academic-bridge";
import type { QuestionItem } from "@/data/mockStore";
import type {
  AcademicSubjectDetail,
  PracticeItem,
} from "@/components/academic/subject-detail";
import type {
  PracticeQuestion,
  PracticeSession,
} from "./practice-types";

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

function toPracticeQuestion(
  q: QuestionItem,
  topicName: string,
  shuffleOptions: boolean,
  seed: number,
  ids?: { topicId?: string; chapterId?: string; chapterName?: string },
  setMarking?: "full" | "partial",
): PracticeQuestion {
  // Option ids are the option's place in the bank question, so they survive shuffling.
  const paired = q.options.map((text, i) => ({
    id: `o${i + 1}`,
    text,
    media: q.optionMedia?.[i] ?? null,
    correct: q.correctIndexes.includes(i),
  }));
  const ordered = shuffleOptions ? shuffle(paired, seed) : paired;
  return {
    id: q.id,
    stem: q.stem,
    media: q.media,
    options: ordered.map((o) => ({ id: o.id, text: o.text, media: o.media })),
    correctOptionIds: ordered.filter((o) => o.correct).map((o) => o.id),
    correctIndexes: ordered
      .map((o, i) => (o.correct ? i : -1))
      .filter((i) => i >= 0),
    multi: q.type === "multi",
    explanation: q.explanation,
    bloomLevel: q.bloomLevel,
    difficulty: q.difficulty,
    topicName,
    topicId: ids?.topicId ?? q.topicId,
    chapterId: ids?.chapterId ?? q.chapterId,
    chapterName: ids?.chapterName,
    marks: q.marks || 1,
    marking: markingOf("practice", setMarking, q.marking),
  };
}

// ---------------------------------------------------------------- demo bank

type DemoSpec = Omit<PracticeQuestion, "id" | "topicName">;

function demoQuestions(topic: string, chapter: string, subject: string): DemoSpec[] {
  return [
    {
      stem: `In ${topic}, which statement best captures the core idea?`,
      options: [
        { text: `${topic} describes how the concept behaves under normal conditions` },
        { text: `${topic} is only a naming convention with no behavioural meaning` },
        { text: `${topic} applies only to hardware, never to design decisions` },
        { text: `${topic} is interchangeable with every other idea in ${chapter}` },
      ],
      correctIndexes: [0],
      multi: false,
      explanation: `${topic} is a behavioural idea: it tells you what happens and why, which is why it shows up throughout ${chapter}.`,
      bloomLevel: "understand",
      difficulty: "easy",
      marks: 1,
    },
    {
      stem: "Study the diagram below. Which relationship does it show?",
      media: {
        kind: "image",
        url: "/materials/er-diagram.svg",
        caption: "Entity relationship fragment",
      },
      options: [
        { text: "Many-to-many" },
        { text: "One-to-one" },
        { text: "One-to-many" },
        { text: "No relationship" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The M and N cardinalities on either side of the relationship diamond mark a many-to-many relationship, which is resolved with a junction table.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Which shaded diagram represents keeping only the rows that match in both sets?",
      options: [
        { text: "Overlap only", media: "/materials/join-inner.svg" },
        { text: "All of A", media: "/materials/join-left.svg" },
        { text: "Everything", media: "/materials/join-full.svg" },
        { text: "Non-matching only", media: "/materials/join-outer-only.svg" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Only the intersection is retained when both sides must match — the other diagrams keep unmatched rows too.",
      bloomLevel: "analyze",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: `Read the scenario.\n\nA ${subject} team notices that the same fact is stored in three different places. When one copy is updated the other two are missed, and reports start disagreeing with each other.\n\nWhat is the underlying problem, and what fixes it?`,
      options: [
        { text: "Uncontrolled redundancy — remove the duplicate copies and reference a single source" },
        { text: "Slow hardware — add more memory" },
        { text: "Too few reports — generate reports less often" },
        { text: "Poor naming — rename the columns" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "When a fact lives in several places, updates drift apart. Storing it once and referencing it keeps every reader consistent.",
      bloomLevel: "analyze",
      difficulty: "hard",
      marks: 1,
    },
    {
      stem: "Watch the clip, then answer: what should you focus on first when reviewing this kind of walkthrough?",
      media: {
        kind: "video",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        caption: "Short walkthrough clip",
      },
      options: [
        { text: "The reasoning behind each step" },
        { text: "The colour of the interface" },
        { text: "The length of the clip" },
        { text: "The background music" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Walkthroughs are useful for the reasoning they expose — the steps are easy to memorise, the reasoning is what transfers to new problems.",
      bloomLevel: "evaluate",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Which of the following are true? (select all that apply)",
      options: [
        { text: `${topic} needs practice as well as reading` },
        { text: `Worked examples help transfer ${topic} to new problems` },
        { text: `${topic} can be mastered by memorising definitions alone` },
        { text: `Mistakes in ${topic} usually point at a missing prerequisite` },
      ],
      correctIndexes: [0, 1, 3],
      multi: true,
      explanation:
        "Definitions alone rarely transfer; practice, worked examples and tracing errors back to prerequisites do.",
      bloomLevel: "evaluate",
      difficulty: "hard",
      marks: 2,
    },
    {
      stem: "Look at this table. Which rule does it break?",
      media: {
        kind: "image",
        url: "/materials/normal-forms.svg",
        caption: "STUDENT_SUBJECTS table",
      },
      options: [
        { text: "Every cell must hold a single value" },
        { text: "Every table must have a foreign key" },
        { text: "Column names must be lowercase" },
        { text: "Tables must have fewer than ten rows" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The subjects column packs several values into one cell, which breaks the single-value (atomicity) rule.",
      bloomLevel: "remember",
      difficulty: "easy",
      marks: 1,
    },
    {
      stem: `Listen to the clip, then answer: what does the speaker say makes ${topic} stick?`,
      media: {
        kind: "audio",
        url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
        caption: `Audio note — studying ${topic}`,
      },
      options: [
        { text: "Explaining it back in your own words and testing yourself" },
        { text: "Listening to the recording on repeat" },
        { text: "Copying the slides word for word" },
        { text: "Leaving it until revision week" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Self-explanation plus retrieval beats passive listening or copying, which feel productive but leave little behind.",
      bloomLevel: "understand",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: `Watch the explainer, then pick the diagram that matches the idea it describes for ${chapter}.`,
      media: {
        kind: "youtube",
        url: "https://www.youtube.com/watch?v=wR0jg0eQsZA",
        caption: "Short explainer video",
      },
      options: [
        { text: "Rows kept only when both sides match", media: "/materials/join-inner.svg" },
        { text: "Every row from the left side", media: "/materials/join-left.svg" },
        { text: "Everything from both sides", media: "/materials/join-full.svg" },
        { text: "Only the rows with no match", media: "/materials/join-outer-only.svg" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The clip describes combining two sources on a shared key and keeping only the matches — that is the intersection.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: `True or false: skipping ${topic} makes later material in ${chapter} harder to follow.`,
      options: [{ text: "True" }, { text: "False" }],
      correctIndexes: [0],
      multi: false,
      explanation: `${chapter} builds on ${topic}; gaps here surface later as confusion rather than as obvious mistakes.`,
      bloomLevel: "understand",
      difficulty: "easy",
      marks: 1,
    },
    {
      stem: `Which approach gives the most reliable improvement in ${topic}?`,
      options: [
        { text: "Attempt questions first, then check the explanation for the ones you missed" },
        { text: "Re-read the notes until they feel familiar" },
        { text: "Highlight every definition" },
        { text: "Watch videos at double speed" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Retrieval practice followed by targeted correction outperforms re-reading, which mostly builds familiarity.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: `A classmate says: "I understood ${topic} in class but I cannot solve the exercises." What is the most likely gap?`,
      options: [
        { text: "Procedural fluency — they can follow the idea but have not practised applying it" },
        { text: "They need a faster laptop" },
        { text: "The exercises are unrelated to the topic" },
        { text: "They should skip ahead to the next chapter" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Recognition is not the same as production. The fix is timed practice on varied problems, not more explanation.",
      bloomLevel: "analyze",
      difficulty: "medium",
      marks: 1,
    },
  ];
}

/**
 * A demo showcase set: eight questions, each using a different combination of
 * question media (text, paragraph, image, video, YouTube) and answer media
 * (text, image, image + caption, true/false), plus single and multi select.
 */
function showcaseQuestions(): DemoSpec[] {
  return [
    {
      stem: "Which statement best distinguishes data from information?",
      options: [
        { text: "Data are raw facts; information is data placed in context so it answers a question" },
        { text: "Data and information mean the same thing in a database" },
        { text: "Information is stored on disk, data is stored in memory" },
        { text: "Data is always numeric, information is always text" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Raw facts on their own carry no meaning. Once they are organised, summarised or related to a question, they become information.",
      bloomLevel: "understand",
      difficulty: "easy",
      marks: 1,
    },
    {
      stem: "Read the scenario.\n\nA college stores every swipe of a student ID card: card number, gate number and timestamp. Nobody looks at the raw log. At the end of the term, an administrator produces a chart showing average daily attendance per programme, and the Dean uses it to move two lab sessions.\n\nWhich part of this story is information rather than data, and why?",
      options: [
        { text: "The attendance chart — the swipes were aggregated and framed against a decision the Dean had to make" },
        { text: "The swipe log — it is the largest and most detailed dataset" },
        { text: "The card numbers — they identify individual students" },
        { text: "Nothing here is information until it is printed" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Volume and detail do not create meaning. The chart is information because it was processed and interpreted for a specific decision.",
      bloomLevel: "analyze",
      difficulty: "hard",
      marks: 2,
    },
    {
      stem: "Study the diagram. Which relationship does it show?",
      media: {
        kind: "image",
        url: "/materials/er-diagram.svg",
        caption: "Entity relationship fragment",
      },
      options: [
        { text: "Many-to-many" },
        { text: "One-to-one" },
        { text: "One-to-many" },
        { text: "No relationship" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The M and N cardinalities on either side of the relationship diamond mark a many-to-many relationship, which is resolved with a junction table.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Which shaded diagram keeps only the rows that match in both sets?",
      options: [
        { text: "Overlap only", media: "/materials/join-inner.svg" },
        { text: "All of A", media: "/materials/join-left.svg" },
        { text: "Everything", media: "/materials/join-full.svg" },
        { text: "Non-matching only", media: "/materials/join-outer-only.svg" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Only the intersection is retained when both sides must match — the other diagrams keep unmatched rows too.",
      bloomLevel: "analyze",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Look at the table below, then select every option that would turn this raw content into usable information. (select all that apply)",
      media: {
        kind: "image",
        url: "/materials/normal-forms.svg",
        caption: "STUDENT_SUBJECTS table",
      },
      options: [
        {
          text: "Split the packed cell so each row holds one subject",
          media: "/materials/raw-data-card.svg",
        },
        {
          text: "Summarise the cleaned rows into a chart the reader can act on",
          media: "/materials/information-chart.svg",
        },
        { text: "Leave the values packed but rename the column", media: "/materials/join-full.svg" },
        { text: "Delete the table so the report has fewer rows", media: "/materials/join-outer-only.svg" },
      ],
      correctIndexes: [0, 1],
      multi: true,
      explanation:
        "Atomic values make the data queryable, and summarising the result against a question is what turns it into information. Renaming or deleting changes nothing about meaning.",
      bloomLevel: "evaluate",
      difficulty: "hard",
      marks: 2,
    },
    {
      stem: "Watch the clip, then answer: what should you focus on first when reviewing a walkthrough like this?",
      media: {
        kind: "video",
        url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        caption: "Short walkthrough clip",
      },
      options: [
        { text: "The reasoning behind each step" },
        { text: "The colour of the interface" },
        { text: "The length of the clip" },
        { text: "The background music" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Walkthroughs are useful for the reasoning they expose — the steps are easy to memorise, the reasoning is what transfers to new problems.",
      bloomLevel: "evaluate",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Watch the short explainer above. Which picture represents the OUTPUT side of the data → information pipeline it describes?",
      media: {
        kind: "youtube",
        url: "https://www.youtube.com/watch?v=wR0jg0eQsZA",
        caption: "What is a database? (explainer)",
      },
      options: [
        { text: "A summarised weekly chart", media: "/materials/information-chart.svg" },
        { text: "An unlabelled list of rows", media: "/materials/raw-data-card.svg" },
        { text: "A blank relationship diagram", media: "/materials/er-diagram.svg" },
        { text: "A table with packed cells", media: "/materials/normal-forms.svg" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "The pipeline ends with something a reader can act on. The raw rows, the schema sketch and the unclean table all sit on the input side.",
      bloomLevel: "apply",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: "Listen to the short clip, then answer: what turns the readings the speaker describes into information?",
      media: {
        kind: "audio",
        url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        caption: "Audio clip — data, context and meaning",
      },
      options: [
        { text: "Comparing them against a context someone can act on" },
        { text: "Storing them in a bigger table" },
        { text: "Sorting them alphabetically" },
        { text: "Backing them up nightly" },
      ],
      correctIndexes: [0],
      multi: false,
      explanation:
        "Readings only become information once they are placed against a threshold, a trend or a decision. Storage, sorting and backups keep the data safe but add no meaning.",
      bloomLevel: "understand",
      difficulty: "medium",
      marks: 1,
    },
    {
      stem: 'True or false: the reading `temp = 41` is information on its own.\n\n`sensor_id=7, temp=41, ts=2026-03-04T09:12Z`',
      options: [{ text: "True" }, { text: "False" }],
      correctIndexes: [1],
      multi: false,
      explanation:
        "False. Without units, a location and an expected range, the number is a raw fact. It becomes information once it is compared against a threshold that someone can act on.",
      bloomLevel: "remember",
      difficulty: "easy",
      marks: 1,
    },
  ];
}

/** Practice cards that should render the full multimedia showcase set. */
function isShowcaseItem(item: PracticeItem): boolean {
  return item.topicId === "dbms-c0-t0" && item.setIndex === 2;
}

function buildDemoQuestions(
  item: PracticeItem,
  subjectName: string,
  count: number,
): PracticeQuestion[] {
  const ids = {
    topicId: item.topicId,
    chapterId: item.chapterId,
    chapterName: item.chapterName,
  };
  if (isShowcaseItem(item)) {
    return showcaseQuestions().map((spec, i) => ({
      ...spec,
      ...ids,
      id: `${item.id}-showcase-${i}`,
      topicName: item.topicName,
    }));
  }
  const seed = hashStr(item.id);
  const pool = shuffle(
    demoQuestions(item.topicName, item.chapterName, subjectName),
    seed,
  );
  const filtered =
    item.difficulty === "Easy"
      ? pool.filter((q) => q.difficulty !== "hard")
      : item.difficulty === "Hard"
        ? pool.filter((q) => q.difficulty !== "easy")
        : pool;
  const base = filtered.length >= 4 ? filtered : pool;
  const out: PracticeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const spec = base[i % base.length];
    out.push({
      ...spec,
      ...ids,
      id: `${item.id}-demo-${i}`,
      topicName: item.topicName,
    });
  }
  return out;
}


// ------------------------------------------------------------------ resolve

export function buildPracticeSession(
  detail: AcademicSubjectDetail,
  practiceId: string,
  override: AcademicOverrideSubject | null,
): PracticeSession | null {
  const item = detail.practiceItems.find((p) => p.id === practiceId);
  if (!item) return null;

  const seed = hashStr(practiceId);
  const sets = (override?.practiceSets ?? []).filter((s) => s.published);
  const allBank = (override?.questions ?? []).filter(
    (q) => q.published && q.active !== false && q.type !== "short" && q.type !== "video",
  );

  let questions: PracticeQuestion[] = [];
  let title = `Practice set ${item.setIndex} · ${item.topicName}`;
  let timeLimitMinutes = 0;
  let retakes = 3;
  let reveal: "immediate" | "end" = "immediate";
  let source: PracticeSession["source"] = "demo";
  let sourceLabel = "Demo question set";
  let setId: string | undefined;
  let adaptive: PracticeSession["adaptive"] = undefined;

  // The multimedia showcase card always plays its own set, even when the
  // subject has configured practice sets in Operations Admin.
  if (sets.length > 0 && !isShowcaseItem(item)) {
    const set = sets[seed % sets.length];
    // The set's filters narrow the bank in every mode and every bucket.
    const bank = filterPool(set, allBank);
    const shuffleMode = shuffleModeOf(set);
    const overrideTopics = override?.chapters.flatMap((c) =>
      c.topics.map((t) => ({
        topicId: t.id,
        topicName: t.name,
        chapterId: c.id,
        chapterName: c.name,
      })),
    );
    const topicNameFor = (topicId?: string) =>
      overrideTopics?.find((t) => t.topicId === topicId)?.topicName ??
      item.topicName;
    const idsFor = (topicId?: string) => {
      const byId = overrideTopics?.find((t) => t.topicId === topicId);
      if (byId)
        return {
          topicId: byId.topicId,
          chapterId: byId.chapterId,
          chapterName: byId.chapterName,
        };
      return { topicId, chapterId: item.chapterId, chapterName: item.chapterName };
    };

    const bucketsMode = set.mode === "buckets";
    // Buckets, Pick from bank and Auto-with-counts papers all come from the shared generator.
    const generated = usesGeneratedPaper(set);
    const paper = generated
      ? generatePaper(set, CURRENT_STUDENT_ID, {
          bank: "practice",
          eligible: bank,
          library: (override?.questionBuckets ?? []).filter((b) => b.bank === "practice"),
        })
      : null;
    // The bank no longer meets the set's counts: block new attempts.
    if (generated && !paper) return null;
    const bucketed = generated;
    const paperMeta = new Map((paper ?? []).map((p) => [p.question.id, p]));
    let picked = paper
      ? paper.map((p) => p.question)
      : set.mode === "custom"
        ? (set.customQuestions ?? [])
        : bank.filter(
            (q) =>
              (!set.topicId || q.topicId === set.topicId) &&
              (set.difficulty === "Mixed" ||
                q.difficulty === set.difficulty.toLowerCase()) &&
              (set.bloomMix.length === 0 || set.bloomMix.some((b) => b === q.bloomLevel)),
          );

    if (!bucketed && set.mode !== "custom" && picked.length < 3) {
      picked = bank.filter(
        (q) => !set.topicId || q.topicId === set.topicId,
      );
    }
    if (!bucketed && set.mode !== "custom" && picked.length < 3) picked = bank;

    // Adaptive sets serve questions live from the eligible pool.
    const adaptiveOn =
      !!set.adaptive && set.mode !== "custom" && set.mode !== "manual" && !bucketsMode;
    if (adaptiveOn && picked.length >= 4) {
      const pool = picked.map((q, i) =>
        toPracticeQuestion(
          q,
          topicNameFor(q.topicId),
          set.shuffleOptions !== false,
          seed + i * 31,
          idsFor(q.topicId),
          set.multiMarking,
        ),
      );
      const length = Math.max(
        3,
        Math.min(set.adaptiveLength ?? DEFAULT_ADAPTIVE.length, pool.length),
      );
      adaptive = {
        ...DEFAULT_ADAPTIVE,
        start: set.adaptiveStart ?? DEFAULT_ADAPTIVE.start,
        length,
        minQuestions: Math.min(
          length,
          set.adaptiveMinQuestions ?? DEFAULT_ADAPTIVE.minQuestions,
        ),
        earlyStop: set.adaptiveEarlyStop !== false,
        coverage: set.adaptiveCoverage ?? DEFAULT_ADAPTIVE.coverage,
        precision: set.adaptivePrecision ?? "standard",
        pool,
      };
      questions = pool.slice(0, length);
      title = set.title;
      timeLimitMinutes = set.timeLimitMinutes ?? 0;
      retakes = set.retakes ?? 3;
      reveal = set.reveal ?? "immediate";
      source = "configured";
      setId = set.id;
      sourceLabel = "Adaptive set configured in Operations Admin";
    } else if (picked.length >= (paper || set.mode === "custom" ? 1 : 3)) {
      // A generated paper is already in its final order (shuffle is its last step).
      const ordered = paper || shuffleMode !== "all" ? picked : shuffle(picked, seed);
      const wanted =
        paper || set.mode === "custom"
          ? ordered.length
          : Math.min(ordered.length, set.totalQuestions ?? (set.questionCount || item.questionCount));
      questions = ordered
        .slice(0, wanted)
        .map((q, i) =>
          toPracticeQuestion(
            q,
            topicNameFor(q.topicId),
            set.shuffleOptions !== false,
            seed + i * 31,
            idsFor(q.topicId),
            set.multiMarking,
          ),
        )
        .map((q, i) => ({
          ...q,
          position: i + 1,
          isPinned: paperMeta.get(q.id)?.isPinned ?? false,
          bucketId: paperMeta.get(q.id)?.bucketId ?? null,
        }));
      title = set.title;
      timeLimitMinutes = set.timeLimitMinutes ?? 0;
      retakes = set.retakes ?? 3;
      reveal = set.reveal ?? "immediate";
      source = "configured";
      setId = set.id;
      sourceLabel = "Configured in Operations Admin";
    }
  }

  if (questions.length === 0) {
    questions = buildDemoQuestions(
      item,
      detail.subject.name,
      Math.max(5, Math.min(item.questionCount, 10)),
    );
  }

  return {
    practiceId,
    setId,
    subjectId: detail.subject.id,
    subjectName: detail.subject.name,
    subjectCode: detail.subject.code,
    title,
    chapterName: item.chapterName,
    topicName: item.topicName,
    difficulty: item.difficulty,
    questionCount: adaptive ? adaptive.length : questions.length,
    timeLimitMinutes,
    retakes,
    reveal,
    source,
    sourceLabel,
    questions,
    adaptive,
  };
}
