import { academicTerms, type AcademicSubject } from "./mock-data";

// Real demo files wired to specific (subjectId, topicId, pdf-item) combos.
// Any learning item matched here gets a real URL instead of "#".
const REAL_PDF_BY_TOPIC: Record<string, string> = {
  "dbms::dbms-c0-t0": "/materials/data-vs-information.pdf",
};

// Demo transcript wired to one DBMS video so the synced transcript is visible.
const DEMO_TRANSCRIPT_BY_TOPIC: Record<string, { t: number; text: string }[]> = {
  "dbms::dbms-c0-t0": [
    { t: 0, text: "Welcome back. In this clip we separate two words students mix up constantly: data and information." },
    { t: 18, text: "Data is raw, unprocessed facts — a list of numbers, names or timestamps with no context around them." },
    { t: 41, text: "Information is what you get after those facts are organised, filtered or summarised so they answer a question." },
    { t: 66, text: "Example: 82, 74, 91 is data. \"The class average this week is 82\" is information." },
    { t: 94, text: "This is exactly what a database gives you: it stores data, and queries turn that data into information." },
    { t: 121, text: "Common exam trap — students call any table \"information\". If nothing has been processed, it is still just data." },
    { t: 150, text: "Takeaway: data is the input, processing is the step, information is the output that supports a decision." },
  ],
};


export type AcademicTopic = { id: string; name: string; score: number };
export type AcademicChapter = {
  id: string;
  name: string;
  description: string;
  topics: AcademicTopic[];
  avgScore: number;
  attempted: number;
  total: number;
};

export type PracticeDifficulty = "Easy" | "Mixed" | "Hard";

export type PracticeItem = {
  id: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
  setIndex: number;
  difficulty: PracticeDifficulty;
  questionCount: number;
  lastScore: number;
  attemptedAt: string | null;
};


export type AssessmentItem = {
  id: string;
  chapterId: string;
  chapterName: string;
  title: string;
  questionCount: number;
  durationMin: number;
  lastScore: number;
  attemptedAt: string | null;
};

export type LearningResourceType = "pdf" | "image" | "youtube" | "ppt" | "video";

export type LearningItem = {
  id: string;
  chapterId: string;
  chapterName: string;
  topicId?: string;
  topicName?: string;
  title: string;
  type: LearningResourceType;
  url: string;
  durationMin?: number;
  /** Optional teacher-provided transcript (videos) shown beside the player. */
  transcript?: string;
  transcriptCues?: { t: number; text: string }[];
  /** Optional teacher summary / reading notes for documents. */
  summary?: string;
};

export type AcademicSubjectDetail = {
  subject: AcademicSubject;
  termId: string;
  termLabel: string;
  chapters: AcademicChapter[];
  totalChapters: number;
  completedChapters: number;
  totalTopics: number;
  attemptedTopics: number;
  avgScore: number;
  weakCount: number;
  practiceItems: PracticeItem[];
  assessmentItems: AssessmentItem[];
  learningItems: LearningItem[];
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 16777619) >>> 0;
  }
  return h;
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const clamp = (n: number, min = 0, max = 100) =>
  Math.max(min, Math.min(max, Math.round(n)));

// Generic chapter name pool — varied per subject via hash
const CHAPTER_POOLS: string[][] = [
  ["Foundations", "Core Concepts", "Applied Methods", "Advanced Topics", "Case Studies", "Wrap-up"],
  ["Introduction", "Models & Theory", "Design Patterns", "Implementation", "Optimization", "Practice"],
  ["Basics", "Structures", "Algorithms", "Applications", "Edge Cases", "Review"],
  ["Overview", "Principles", "Techniques", "Systems", "Performance", "Mini Project"],
];

const CHAPTER_DESCRIPTIONS = [
  "Foundational concepts and terminology.",
  "Core principles and theory.",
  "Applied techniques and methods.",
  "Advanced topics and patterns.",
  "Worked examples and case studies.",
  "Review, recap and practice.",
];

const TOPIC_POOL = [
  "Definitions",
  "Key terms",
  "Worked examples",
  "Properties",
  "Common pitfalls",
  "Problem solving",
  "Implementation",
  "Edge cases",
  "Performance",
  "Use cases",
  "Practice set",
  "Mini quiz",
];

const DBMS_FOUNDATIONS_TOPICS = [
  "Data vs information",
  "DBMS vs file systems",
  "Database architecture",
  "Three-schema architecture",
  "Data independence",
  "DBMS components",
  "Storage manager",
  "Query processor",
  "Transaction manager",
  "ER model basics",
  "Entities & attributes",
  "Relationships",
  "Cardinality",
  "Weak entities",
  "ER to relational",
  "Relational model",
  "Keys: primary & foreign",
  "Superkeys & candidate keys",
  "Integrity constraints",
  "Relational algebra",
  "Selection & projection",
  "Joins overview",
  "Set operations",
  "Introductory SQL",
  "Data types",
  "NULL handling",
];

export function getAcademicSubjectDetail(
  subjectId: string,
): AcademicSubjectDetail | null {
  let subject: AcademicSubject | undefined;
  let termId = "";
  let termLabel = "";
  for (const t of academicTerms) {
    const s = t.subjects.find((x) => x.id === subjectId);
    if (s) {
      subject = s;
      termId = t.id;
      termLabel = `${t.label} · ${t.year}`;
      break;
    }
  }
  if (!subject) return null;

  const seed = hashStr(subject.id);
  const rand = seededRand(seed);
  const pool = CHAPTER_POOLS[seed % CHAPTER_POOLS.length];
  const chapterCount = 4 + (seed % 3); // 4..6
  const completionFrac = subject.completionPct / 100;
  const targetAvg = subject.scorePct;

  const chapters: AcademicChapter[] = [];
  let totalTopics = 0;
  let attemptedTopics = 0;
  let weakCount = 0;
  let scoreSum = 0;
  let scoreCount = 0;
  let completedChapters = 0;

  for (let i = 0; i < chapterCount; i++) {
    const isDbmsFoundations = subject.id === "dbms" && i === 0;
    const topicCount = isDbmsFoundations
      ? DBMS_FOUNDATIONS_TOPICS.length
      : 4 + Math.floor(rand() * 3); // 4..6
    const chapterFrac = Math.min(
      1,
      Math.max(0, completionFrac + (rand() - 0.5) * 0.25),
    );
    const attemptedInChapter = Math.round(topicCount * chapterFrac);
    const topics: AcademicTopic[] = [];
    let chSum = 0;
    let chCount = 0;
    for (let j = 0; j < topicCount; j++) {
      // Demo: pin DBMS Foundations "Database Architecture" as a weak topic
      // so the Weakest Areas remediation flow has a real entry.
      const isWeakDemoTopic = subject.id === "dbms" && i === 0 && j === 2;
      const attempted = isWeakDemoTopic || j < attemptedInChapter;
      let score = 0;
      if (attempted) {
        score = isWeakDemoTopic
          ? 38
          : clamp(targetAvg + (rand() - 0.5) * 40);
        if (score < 45) weakCount++;
        chSum += score;
        chCount++;
        scoreSum += score;
        scoreCount++;
        attemptedTopics++;
      }
      topics.push({
        id: `${subject.id}-c${i}-t${j}`,
        name: isDbmsFoundations
          ? DBMS_FOUNDATIONS_TOPICS[j]
          : TOPIC_POOL[(seed + i * 7 + j) % TOPIC_POOL.length],
        score,
      });
      totalTopics++;
    }
    const avgScore = chCount > 0 ? Math.round(chSum / chCount) : 0;
    if (attemptedInChapter === topicCount) completedChapters++;
    chapters.push({
      id: `${subject.id}-c${i}`,
      name: isDbmsFoundations ? "Foundations" : pool[i % pool.length],
      description: CHAPTER_DESCRIPTIONS[i % CHAPTER_DESCRIPTIONS.length],
      topics,
      avgScore,
      attempted: attemptedInChapter,
      total: topicCount,
    });
  }

  // Practice items: 2–3 sets per topic
  const practiceItems: PracticeItem[] = [];
  const DIFFS: PracticeDifficulty[] = ["Easy", "Mixed", "Hard"];
  for (const c of chapters) {
    for (const t of c.topics) {
      const topicSeed = hashStr(t.id);
      const setCount = 2 + (topicSeed % 2); // 2 or 3
      for (let k = 0; k < setCount; k++) {
        const difficulty = DIFFS[(topicSeed + k) % DIFFS.length];
        const attempted = t.score > 0 && k === 0;
        practiceItems.push({
          id: `${t.id}-prac-${k}`,
          chapterId: c.id,
          chapterName: c.name,
          topicId: t.id,
          topicName: t.name,
          setIndex: k + 1,
          difficulty,
          questionCount: 8 + Math.floor(rand() * 13), // 8..20
          lastScore: attempted ? t.score : 0,
          attemptedAt: attempted ? "Recently" : null,
        });
      }
    }
  }


  // Assessment items: 1–3 per chapter
  const assessmentItems: AssessmentItem[] = [];
  const ASSESSMENT_KINDS = ["Quiz", "Mock test", "Mid-chapter test", "End-of-chapter test"];
  for (const c of chapters) {
    const count = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < count; k++) {
      const kind = ASSESSMENT_KINDS[(hashStr(c.id) + k) % ASSESSMENT_KINDS.length];
      const attempted = rand() < Math.max(0.2, c.attempted / Math.max(1, c.total));
      assessmentItems.push({
        id: `${c.id}-a${k}`,
        chapterId: c.id,
        chapterName: c.name,
        title: `${c.name} — ${kind} ${k + 1}`,
        questionCount: 10 + Math.floor(rand() * 21), // 10..30
        durationMin: 15 + Math.floor(rand() * 4) * 15, // 15/30/45/60
        lastScore: attempted ? clamp(c.avgScore + (rand() - 0.5) * 20) : 0,
        attemptedAt: attempted ? "Recently" : null,
      });
    }
  }

  // Learning items: 3–5 per chapter, mix of types, some topic-tagged
  const learningItems: LearningItem[] = [];
  const TYPES: LearningResourceType[] = ["pdf", "youtube", "video", "ppt", "image"];
  const TITLE_BY_TYPE: Record<LearningResourceType, string[]> = {
    pdf: ["Chapter notes", "Reference handout", "Cheat sheet"],
    youtube: ["Concept walkthrough", "Worked example video", "Lecture recording"],
    video: ["Lab demo", "Solution walkthrough", "Recap video"],
    ppt: ["Lecture slides", "Tutorial deck", "Summary slides"],
    image: ["Diagram", "Flow chart", "Reference chart"],
  };
  for (const c of chapters) {
    // 1 chapter-level "general" overview item (e.g., chapter notes)
    const generalType: LearningResourceType = "pdf";
    const generalTitles = TITLE_BY_TYPE[generalType];
    learningItems.push({
      id: `${c.id}-l-general`,
      chapterId: c.id,
      chapterName: c.name,
      title: `${generalTitles[0]} — ${c.name}`,
      type: generalType,
      url: "#",
    });

    // Per-topic learning items: 2–3 per topic, mixed types
    for (const t of c.topics) {
      const topicSeed = hashStr(t.id);
      const perTopic = 2 + (topicSeed % 2); // 2 or 3
      for (let k = 0; k < perTopic; k++) {
        const type = TYPES[(topicSeed + k) % TYPES.length];
        const titles = TITLE_BY_TYPE[type];
        const title = `${titles[k % titles.length]} — ${t.name}`;
        const realUrl =
          type === "pdf"
            ? REAL_PDF_BY_TOPIC[`${subject.id}::${t.id}`]
            : undefined;
        learningItems.push({
          id: `${t.id}-l${k}`,
          chapterId: c.id,
          chapterName: c.name,
          topicId: t.id,
          topicName: t.name,
          title,
          type,
          url: realUrl ?? "#",
          durationMin:
            type === "youtube" || type === "video"
              ? 5 + Math.floor(rand() * 25)
              : undefined,
        });
      }

      // Attach the demo transcript to this topic's first video item
      const demoCues = DEMO_TRANSCRIPT_BY_TOPIC[`${subject.id}::${t.id}`];
      if (demoCues) {
        const vIdx = learningItems.findIndex(
          (li) =>
            li.topicId === t.id && (li.type === "video" || li.type === "youtube"),
        );
        if (vIdx >= 0) {
          learningItems[vIdx] = {
            ...learningItems[vIdx],
            transcriptCues: demoCues,
          };
        }
      }

      // Guarantee a real PDF "Chapter notes" item for wired topics
      const wiredUrl = REAL_PDF_BY_TOPIC[`${subject.id}::${t.id}`];
      if (wiredUrl) {
        const idx = learningItems.findIndex(
          (li) => li.topicId === t.id && li.type === "pdf",
        );
        if (idx >= 0) {
          learningItems[idx] = {
            ...learningItems[idx],
            title: `Chapter notes — ${t.name}`,
            url: wiredUrl,
          };
        } else {
          learningItems.push({
            id: `${t.id}-l-pdf`,
            chapterId: c.id,
            chapterName: c.name,
            topicId: t.id,
            topicName: t.name,
            title: `Chapter notes — ${t.name}`,
            type: "pdf",
            url: wiredUrl,
          });
        }
      }
    }
  }

  return {
    subject,
    termId,
    termLabel,
    chapters,
    totalChapters: chapterCount,
    completedChapters,
    totalTopics,
    attemptedTopics,
    avgScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0,
    weakCount,
    practiceItems,
    assessmentItems,
    learningItems,
  };
}
