// Mock data for the Skill Agent screens (Practice / Assessments / Dashboard).
// Static data — no backend involved.

export type Subject = {
  id: string;
  name: string;
  description: string;
  chapters: Chapter[];
  durationLabel: string;
  views: number;
  scorePct: number;
  completionPct: number;
};

export type Chapter = {
  id: string;
  name: string;
  description: string;
  topics: Topic[];
  durationLabel: string;
  views: number;
};

export type Topic = {
  id: string;
  name: string;
  score: number; // 0..100, 0 means not attempted
};

const t = (id: string, name: string, score: number): Topic => ({ id, name, score });

const algoChapters: Chapter[] = [
  {
    id: "bit",
    name: "Bit Manipulation Techniques",
    description:
      "Assess your ability to solve algorithmic problems using efficient bit-level operations that minimize computation time and memory usage.",
    durationLabel: "10 Minutes",
    views: 599,
    topics: [t("bm-1", "AND/OR/XOR basics", 41), t("bm-2", "Bit tricks", 49)],
  },
  {
    id: "dnc",
    name: "Divide and Conquer Algorithms and Recursion Strategies",
    description:
      "Assess how well you apply recursion and divide-and-conquer strategies to break problems into subproblems and build optimal algorithms.",
    durationLabel: "10 Minutes",
    views: 719,
    topics: [t("dc-1", "Merge sort", 40), t("dc-2", "Master theorem", 39)],
  },
  {
    id: "dp",
    name: "Dynamic Programming Techniques and Applications",
    description:
      "Assess your understanding of breaking problems into subproblems and reusing solutions, ensuring you can optimize complex tasks.",
    durationLabel: "10 Minutes",
    views: 946,
    topics: [t("dp-1", "Memoization", 49), t("dp-2", "Tabulation", 38), t("dp-3", "Knapsack", 40)],
  },
  {
    id: "greedy",
    name: "Greedy Algorithms and Optimization Strategies",
    description:
      "Assess your ability to apply greedy techniques to solve optimization problems by choosing locally optimal solutions that lead to globally good outcomes.",
    durationLabel: "10 Minutes",
    views: 555,
    topics: [t("gr-1", "Activity selection", 36), t("gr-2", "Huffman coding", 35)],
  },
  {
    id: "rec",
    name: "Recursive Techniques and Problem Solving",
    description:
      "Assess your ability to apply recursive strategies to break down complex problems and build efficient solutions through stepwise refinement.",
    durationLabel: "10 Minutes",
    views: 970,
    topics: [t("rc-1", "Backtracking", 18), t("rc-2", "Tail recursion", 31)],
  },
  {
    id: "search",
    name: "Searching Algorithms",
    description:
      "Assess how well you can identify, apply, and compare different searching techniques to locate data efficiently within structured collections.",
    durationLabel: "10 Minutes",
    views: 715,
    topics: [t("se-1", "Binary search", 59), t("se-2", "BFS", 57)],
  },
  {
    id: "sw",
    name: "Sliding Window Techniques and Pattern Optimization",
    description:
      "Assess your understanding of the sliding window approach to identify repeating patterns and optimize performance in array and string problems.",
    durationLabel: "10 Minutes",
    views: 749,
    topics: [
      t("sw-1", "Fixed window", 58),
      t("sw-2", "Variable window", 53),
      t("sw-3", "Two pointers", 51),
    ],
  },
  {
    id: "sort",
    name: "Sorting Algorithms",
    description:
      "Assess your ability to analyze, compare, and apply various sorting techniques to organize data efficiently based on performance.",
    durationLabel: "10 Minutes",
    views: 824,
    topics: [t("so-1", "Quick sort", 52), t("so-2", "Merge sort", 48), t("so-3", "Heap sort", 51)],
  },
  {
    id: "tp",
    name: "Two Pointer Methods for Array Problems",
    description: "Assess your ability to use two-pointer techniques for array and string problems.",
    durationLabel: "10 Minutes",
    views: 612,
    topics: [t("tp-1", "Pair sum", 40), t("tp-2", "Partitioning", 30)],
  },
];

const cChapters: Chapter[] = [
  {
    id: "c-1",
    name: "Basics & Syntax",
    description: "Variables, types, operators.",
    durationLabel: "10 Minutes",
    views: 540,
    topics: [
      t("c1-1", "Data types", 58),
      t("c1-2", "Operators", 56),
      t("c1-3", "Keywords & identifiers", 72),
      t("c1-4", "Constants & literals", 64),
      t("c1-5", "Type casting", 41),
      t("c1-6", "Input/output (printf/scanf)", 0),
    ],
  },
  {
    id: "c-2",
    name: "Control Flow",
    description: "Branches and loops.",
    durationLabel: "10 Minutes",
    views: 480,
    topics: [
      t("c2-1", "If/else", 0),
      t("c2-2", "Loops", 0),
      t("c2-3", "Switch/case", 0),
      t("c2-4", "Break & continue", 0),
      t("c2-5", "Goto statement", 0),
      t("c2-6", "Nested loops", 0),
    ],
  },
  {
    id: "c-3",
    name: "Functions",
    description: "Definitions, scope, recursion.",
    durationLabel: "10 Minutes",
    views: 460,
    topics: [
      t("c3-1", "Recursion", 27),
      t("c3-2", "Function declaration", 62),
      t("c3-3", "Parameter passing", 55),
      t("c3-4", "Scope & lifetime", 48),
      t("c3-5", "Storage classes", 22),
      t("c3-6", "Inline functions", 0),
    ],
  },
  {
    id: "c-4",
    name: "Pointers",
    description: "Memory and indirection.",
    durationLabel: "10 Minutes",
    views: 800,
    topics: [
      t("c4-1", "Pointer arithmetic", 30),
      t("c4-2", "Function pointers", 39),
      t("c4-3", "Null & dangling pointers", 44),
      t("c4-4", "Pointer to pointer", 28),
      t("c4-5", "Pointers vs arrays", 51),
      t("c4-6", "Pointer to struct", 0),
    ],
  },
  {
    id: "c-5",
    name: "Arrays & Strings",
    description: "Indexing, traversal.",
    durationLabel: "10 Minutes",
    views: 520,
    topics: [
      t("c5-1", "Arrays", 45),
      t("c5-2", "Strings", 35),
      t("c5-3", "Multidimensional arrays", 38),
      t("c5-4", "String library (string.h)", 62),
      t("c5-5", "String parsing", 47),
      t("c5-6", "Array of pointers", 0),
    ],
  },
  {
    id: "c-6",
    name: "Structs & Unions",
    description: "Composite types.",
    durationLabel: "10 Minutes",
    views: 320,
    topics: [
      t("c6-1", "Structs", 0),
      t("c6-2", "Unions", 0),
      t("c6-3", "Nested structs", 0),
      t("c6-4", "Typedef", 41),
      t("c6-5", "Bit fields", 0),
    ],
  },
  {
    id: "c-7",
    name: "Dynamic Memory",
    description: "malloc/free.",
    durationLabel: "10 Minutes",
    views: 450,
    topics: [
      t("c7-1", "Heap allocation", 31),
      t("c7-2", "calloc & realloc", 29),
      t("c7-3", "Free & memory leaks", 36),
      t("c7-4", "Dangling pointers", 18),
      t("c7-5", "Memory layout", 0),
    ],
  },
  {
    id: "c-8",
    name: "File I/O",
    description: "fopen, fread, fwrite.",
    durationLabel: "10 Minutes",
    views: 280,
    topics: [
      t("c8-1", "File handling", 0),
      t("c8-2", "Text vs binary files", 0),
      t("c8-3", "fseek & ftell", 0),
      t("c8-4", "Error handling", 0),
    ],
  },
  {
    id: "c-9",
    name: "Preprocessor",
    description: "Macros and includes.",
    durationLabel: "10 Minutes",
    views: 220,
    topics: [
      t("c9-1", "Macros", 0),
      t("c9-2", "#include & header guards", 38),
      t("c9-3", "Conditional compilation", 0),
      t("c9-4", "Predefined macros", 0),
    ],
  },
];

const complexityChapters: Chapter[] = [
  {
    id: "cx-1",
    name: "Big-O & Big-Theta",
    description: "Asymptotic notations.",
    durationLabel: "40 Minutes",
    views: 735,
    topics: [
      t("cx1-1", "Big-O basics", 45),
      t("cx1-2", "Big-Theta", 40),
      t("cx1-3", "Best vs worst", 50),
      t("cx1-4", "Amortized", 35),
    ],
  },
];

const dsChapters: Chapter[] = [
  {
    id: "ds-1",
    name: "Arrays",
    description: "Static arrays.",
    durationLabel: "10 Minutes",
    views: 780,
    topics: [t("ds1-1", "1D arrays", 56)],
  },
  {
    id: "ds-2",
    name: "Linked Lists",
    description: "Singly/doubly.",
    durationLabel: "10 Minutes",
    views: 690,
    topics: [t("ds2-1", "Singly LL", 52)],
  },
  {
    id: "ds-3",
    name: "Stacks",
    description: "LIFO.",
    durationLabel: "10 Minutes",
    views: 580,
    topics: [t("ds3-1", "Stack ops", 49)],
  },
  {
    id: "ds-4",
    name: "Queues",
    description: "FIFO.",
    durationLabel: "10 Minutes",
    views: 540,
    topics: [t("ds4-1", "Queue ops", 53)],
  },
  {
    id: "ds-5",
    name: "Trees",
    description: "Binary trees.",
    durationLabel: "10 Minutes",
    views: 720,
    topics: [t("ds5-1", "BFS/DFS", 51)],
  },
  {
    id: "ds-6",
    name: "Heaps",
    description: "Min/max heaps.",
    durationLabel: "10 Minutes",
    views: 480,
    topics: [t("ds6-1", "Heapify", 47)],
  },
  {
    id: "ds-7",
    name: "Graphs",
    description: "Adjacency lists.",
    durationLabel: "10 Minutes",
    views: 670,
    topics: [t("ds7-1", "Traversal", 45)],
  },
  {
    id: "ds-8",
    name: "Hash Tables",
    description: "Hashing.",
    durationLabel: "10 Minutes",
    views: 620,
    topics: [t("ds8-1", "Open addressing", 50)],
  },
  {
    id: "ds-9",
    name: "Tries",
    description: "Prefix trees.",
    durationLabel: "10 Minutes",
    views: 410,
    topics: [t("ds9-1", "Insert/search", 0)],
  },
  {
    id: "ds-10",
    name: "Disjoint Set",
    description: "Union-find.",
    durationLabel: "10 Minutes",
    views: 380,
    topics: [t("ds10-1", "Union by rank", 0)],
  },
];

const dbmsChapters: Chapter[] = [
  {
    id: "db-1",
    name: "Relational Model",
    description: "Tables and keys.",
    durationLabel: "1 Hr 10 Min",
    views: 729,
    topics: [
      t("db1-1", "Keys", 60),
      t("db1-2", "Normalization", 55),
      t("db1-3", "ER models", 65),
      t("db1-4", "SQL DDL", 58),
      t("db1-5", "SQL DML", 62),
      t("db1-6", "Joins", 57),
      t("db1-7", "Transactions", 60),
    ],
  },
];

const oopChapters: Chapter[] = [
  {
    id: "oop-1",
    name: "Encapsulation",
    description: "Access control.",
    durationLabel: "10 Minutes",
    views: 720,
    topics: [t("oop1-1", "Visibility", 42)],
  },
  {
    id: "oop-2",
    name: "Inheritance",
    description: "Reuse hierarchies.",
    durationLabel: "10 Minutes",
    views: 660,
    topics: [t("oop2-1", "Single", 41)],
  },
  {
    id: "oop-3",
    name: "Polymorphism",
    description: "Overriding.",
    durationLabel: "10 Minutes",
    views: 640,
    topics: [t("oop3-1", "Dynamic dispatch", 38)],
  },
  {
    id: "oop-4",
    name: "Abstraction",
    description: "Interfaces.",
    durationLabel: "10 Minutes",
    views: 590,
    topics: [t("oop4-1", "Abstract classes", 40)],
  },
  {
    id: "oop-5",
    name: "Composition",
    description: "Has-a.",
    durationLabel: "10 Minutes",
    views: 480,
    topics: [t("oop5-1", "Composition", 39)],
  },
  {
    id: "oop-6",
    name: "Design Principles",
    description: "SOLID.",
    durationLabel: "10 Minutes",
    views: 460,
    topics: [t("oop6-1", "SOLID", 0)],
  },
];

const osChapters: Chapter[] = [
  {
    id: "os-1",
    name: "Processes",
    description: "Process model.",
    durationLabel: "10 Minutes",
    views: 760,
    topics: [t("os1-1", "Process states", 45)],
  },
  {
    id: "os-2",
    name: "Threads",
    description: "Concurrency.",
    durationLabel: "10 Minutes",
    views: 700,
    topics: [t("os2-1", "Thread sync", 42)],
  },
  {
    id: "os-3",
    name: "Scheduling",
    description: "CPU scheduling.",
    durationLabel: "10 Minutes",
    views: 680,
    topics: [t("os3-1", "RR / SJF", 44)],
  },
  {
    id: "os-4",
    name: "Memory",
    description: "Virtual memory.",
    durationLabel: "10 Minutes",
    views: 640,
    topics: [t("os4-1", "Paging", 40), t("os4-2", "Segmentation", 38)],
  },
  {
    id: "os-5",
    name: "File Systems",
    description: "Inodes and FS.",
    durationLabel: "10 Minutes",
    views: 540,
    topics: [t("os5-1", "Inodes", 41)],
  },
  {
    id: "os-6",
    name: "I/O",
    description: "Device I/O.",
    durationLabel: "10 Minutes",
    views: 490,
    topics: [t("os6-1", "I/O scheduling", 0)],
  },
  {
    id: "os-7",
    name: "Deadlocks",
    description: "Detection & avoidance.",
    durationLabel: "10 Minutes",
    views: 426,
    topics: [t("os7-1", "Banker's algorithm", 0)],
  },
];

export const SUBJECTS: Subject[] = [
  {
    id: "algorithms",
    name: "Algorithms",
    description:
      "Evaluate your understanding of algorithmic problem-solving by evaluating logic-building, efficiency analysis, and core computational techniques.",
    durationLabel: "1 Hr 30 Min",
    views: 6685,
    scorePct: 50,
    completionPct: 100,
    chapters: algoChapters,
  },
  {
    id: "c-programming",
    name: "C Programming",
    description:
      "Evaluate your foundational programming skills in C by evaluating your ability to write, understand, and debug C code using standard syntax.",
    durationLabel: "1 Hr 30 Min",
    views: 6767,
    scorePct: 38,
    completionPct: 100,
    chapters: cChapters,
  },
  {
    id: "complexities",
    name: "Complexities",
    description:
      "Evaluate your understanding of algorithm complexities, focusing on how they impact performance and efficiency in real-world scenarios.",
    durationLabel: "40 Minutes",
    views: 735,
    scorePct: 49,
    completionPct: 100,
    chapters: complexityChapters,
  },
  {
    id: "data-structures",
    name: "Data Structures",
    description:
      "Evaluate your understanding of core data organization and access techniques to build efficient, logical, and optimized solutions.",
    durationLabel: "1 Hr 40 Min",
    views: 7989,
    scorePct: 51,
    completionPct: 70,
    chapters: dsChapters,
  },
  {
    id: "dbms",
    name: "Database Management System",
    description:
      "Evaluate your understanding of how databases are designed, queried, and maintained to manage structured information effectively and reliably.",
    durationLabel: "1 Hr 10 Min",
    views: 729,
    scorePct: 60,
    completionPct: 14,
    chapters: dbmsChapters,
  },
  {
    id: "oop",
    name: "Object Oriented Programming",
    description:
      "Evaluate your understanding of object-oriented programming by evaluating how well you apply core principles like abstraction, inheritance.",
    durationLabel: "1 Hour",
    views: 3960,
    scorePct: 40,
    completionPct: 60,
    chapters: oopChapters,
  },
  {
    id: "os",
    name: "Operating Systems",
    description:
      "Evaluate your core understanding of operating system functions, focusing on how efficiently you can analyze, compare, and apply key concepts.",
    durationLabel: "1 Hr 10 Min",
    views: 5226,
    scorePct: 42,
    completionPct: 57,
    chapters: osChapters,
  },
];

// ---------- Assessments ----------

export type AssessmentStatus = "completed" | "missed" | "ongoing" | "upcoming";

export type Assessment = {
  id: string;
  subject: string;
  subjectId: string;
  round: 1 | 2;
  description: string;
  durationLabel: string;
  views: number;
  deadline: string; // human readable
  closeDate: string;
  status: AssessmentStatus;
  scorePct?: number;
};

export const ASSESSMENTS: Assessment[] = [
  {
    id: "as-c-r1",
    subject: "C Programming",
    subjectId: "c-programming",
    round: 1,
    description:
      "Assesses your understanding of core C programming concepts, including data types, control structures, memory usage, and runtime behavior.",
    durationLabel: "10 Minutes",
    views: 4926,
    deadline: "Apr 19, 2026, 11:59 PM",
    closeDate: "Apr 19, 2026, 11:59 PM",
    status: "completed",
    scorePct: 52,
  },
  {
    id: "as-os-r1",
    subject: "Operating Systems",
    subjectId: "os",
    round: 1,
    description:
      "Evaluates your grasp of fundamental operating system concepts such as process management, memory handling, file systems, and resource scheduling.",
    durationLabel: "10 Minutes",
    views: 4591,
    deadline: "Apr 19, 2026, 11:59 PM",
    closeDate: "Apr 19, 2026, 11:59 PM",
    status: "missed",
  },
  {
    id: "as-os-r2",
    subject: "Operating Systems",
    subjectId: "os",
    round: 2,
    description:
      "Evaluates your advanced understanding of operating system concepts, including process management, memory allocation, scheduling, and synchronization.",
    durationLabel: "15 Minutes",
    views: 4981,
    deadline: "Apr 19, 2026, 11:59 PM",
    closeDate: "Apr 19, 2026, 11:59 PM",
    status: "missed",
  },
  {
    id: "as-oop-r1",
    subject: "OOPS",
    subjectId: "oop",
    round: 1,
    description:
      "Assesses your overall understanding of object-oriented programming concepts, including encapsulation, inheritance, polymorphism, and abstraction.",
    durationLabel: "15 Minutes",
    views: 6011,
    deadline: "Apr 19, 2026, 11:59 PM",
    closeDate: "Apr 19, 2026, 11:59 PM",
    status: "missed",
  },
  {
    id: "as-oop-r2",
    subject: "OOPS",
    subjectId: "oop",
    round: 2,
    description:
      "Assesses your overall understanding of object-oriented programming concepts, including encapsulation, inheritance, polymorphism, and abstraction.",
    durationLabel: "15 Minutes",
    views: 3481,
    deadline: "Apr 21, 2026, 11:59 PM",
    closeDate: "Apr 21, 2026, 11:59 PM",
    status: "missed",
  },
];

// ---------- Communication metrics ----------

export type CommScore = "Good" | "Moderate" | "Low";

export type CommMetric = {
  key: string;
  label: string;
  description: string;
  score: number; // 0..100
  band: CommScore;
  narrative: string;
  series: { date: string; value: number }[];
};

function band(score: number): CommScore {
  if (score >= 60) return "Good";
  if (score >= 40) return "Moderate";
  return "Low";
}

function makeSeries(base: number, jitter = 6, count = 30): { date: string; value: number }[] {
  const start = new Date(2025, 6, 3);
  const arr: { date: string; value: number }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i * 8);
    const offset = Math.sin(i * 0.6) * jitter + (i % 5 === 0 ? -jitter : 0);
    const value = Math.max(0, Math.min(100, Math.round(base + offset)));
    arr.push({
      date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      value,
    });
  }
  return arr;
}

export const PRACTICE_COMM: CommMetric[] = [
  {
    key: "fluency",
    label: "Fluency",
    description:
      "This score shows how smoothly you spoke without too many long pauses or repeated words.",
    score: 73,
    band: band(73),
    narrative:
      "You are speaking with clarity and a good sense of pace — most of your speech is easy to follow, though slight fluctuations in tempo or idea linkage can still occur. Sharpen your transitions and challenge yourself with complex topics to keep improving.",
    series: makeSeries(73, 6),
  },
  {
    key: "pronunciation",
    label: "Pronunciation",
    description:
      "This measures how clearly you say words. If your pronunciation is clear, people won't have to guess what you're saying.",
    score: 62,
    band: band(62),
    narrative:
      "You pronounce words clearly and understandably. Minor adjustments in stress and rhythm will help your speech sound even more polished and natural.",
    series: makeSeries(62, 8),
  },
  {
    key: "grammar",
    label: "Grammar",
    description:
      "This checks how correctly you formed your sentences—like using the right tense or sentence structure.",
    score: 38,
    band: band(38),
    narrative:
      "You are applying some grammar rules correctly but inconsistently. Work on refining your understanding of tense, articles, and sentence formation for smoother delivery.",
    series: makeSeries(38, 5),
  },
  {
    key: "vocabulary",
    label: "Vocabulary",
    description: "This measures how many different and suitable words you used.",
    score: 46,
    band: band(46),
    narrative:
      "You are expressing yourself well, but expanding your vocabulary will help you speak with more precision. Focus on synonyms and topic-specific terms to improve range and effectiveness.",
    series: makeSeries(46, 4),
  },
];

export const PRACTICE_FILLER_WORDS = ["like", "so", "firstly", "sort", "basically", "just"];
export const PRACTICE_SPEECH_RATE = {
  averageWpm: 143,
  narrative:
    "You're speaking at an ideal pace — clear, steady, and easy to follow. This balance in speed helps you sound confident and composed. Keep maintaining this tempo while focusing on clarity and expression across different topics and settings.",
  series: makeSeries(143, 25, 30).map((p) => ({ date: p.date, value: Math.round(p.value + 60) })),
};

export const ASSESSMENT_COMM: CommMetric[] = [
  {
    key: "fluency",
    label: "Fluency",
    description:
      "This score shows how smoothly you spoke without too many long pauses or repeated words.",
    score: 69,
    band: band(69),
    narrative:
      "You are speaking with clarity and a good sense of pace — most of your speech is easy to follow, though slight fluctuations in tempo or idea linkage can still occur. Sharpen your transitions and challenge yourself with complex topics to keep improving.",
    series: [{ date: "Mar 4", value: 69 }],
  },
  {
    key: "pronunciation",
    label: "Pronunciation",
    description:
      "This measures how clearly you say words. If your pronunciation is clear, people won't have to guess what you're saying.",
    score: 56,
    band: band(56),
    narrative:
      "You are mostly clear, though occasional mispronunciations or blending of words can create confusion. Practice with recordings and tongue placement exercises to refine articulation.",
    series: [{ date: "Mar 4", value: 56 }],
  },
  {
    key: "grammar",
    label: "Grammar",
    description:
      "This checks how correctly you formed your sentences—like using the right tense or sentence structure.",
    score: 25,
    band: band(25),
    narrative:
      "You are applying some grammar rules correctly but inconsistently. Work on refining your understanding of tense, articles, and sentence formation for smoother delivery.",
    series: [{ date: "Mar 4", value: 25 }],
  },
  {
    key: "vocabulary",
    label: "Vocabulary",
    description: "This measures how many different and suitable words you used.",
    score: 42,
    band: band(42),
    narrative:
      "You are expressing yourself well, but expanding your vocabulary will help you speak with more precision. Focus on synonyms and topic-specific terms to improve range and effectiveness.",
    series: [{ date: "Mar 4", value: 42 }],
  },
];

export const ASSESSMENT_FILLER_WORDS = ["like", "so", "firstly"];
export const ASSESSMENT_SPEECH_RATE = {
  averageWpm: 126,
  narrative:
    "You're speaking at an ideal pace — clear, steady, and easy to follow. This balance in speed helps you sound confident and composed. Keep maintaining this tempo while focusing on clarity and expression across different topics and settings.",
  series: [{ date: "Mar 4", value: 146 }],
};

// ---------- Bloom's taxonomy ----------

export const BLOOM_RADAR = [
  { axis: "Application", value: 55 },
  { axis: "Analysis", value: 43 },
  { axis: "Conceptual Understanding", value: 50 },
  { axis: "Evaluation", value: 49 },
  { axis: "Foundational Knowledge", value: 42 },
];

// ---------- Practice tracker heatmap ----------

export type HeatCell = { date: Date; count: number };

export function buildHeatmap(year = 2025): HeatCell[] {
  const cells: HeatCell[] = [];
  const start = new Date(year, 0, 1);
  for (let i = 0; i < 365; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    // Concentrate activity around July (matches screenshot).
    const month = d.getMonth();
    let base = 0;
    if (month >= 5 && month <= 9) {
      base = Math.random() < 0.4 ? Math.floor(Math.random() * 4) : 0;
    } else {
      base = Math.random() < 0.05 ? 1 : 0;
    }
    cells.push({ date: d, count: base });
  }
  return cells;
}

// ---------- Performance summary ----------

export const PRACTICE_PERFORMANCE = {
  overallScorePct: 44,
  totalTestsAvailable: 52,
  totalTestsCompleted: 40,
  completionPct: 77,
  topicCompletion: { done: 40, total: 52 },
  chapterCompletion: { done: 36, total: 43 },
  subjectCompletion: { done: 4, total: 7 },
};

export const ASSESSMENT_PERFORMANCE = {
  overallScorePct: 10,
  completed: 1,
  ongoing: 0,
  upcoming: 0,
  missed: 4,
  // bar chart: subject-wise score, Round 1 vs Round 2
  bars: [
    { subject: "C Programming", round1: 52, round2: 0 },
    { subject: "Operating Systems", round1: 0, round2: 0 },
    { subject: "OOPS", round1: 0, round2: 0 },
  ],
};
