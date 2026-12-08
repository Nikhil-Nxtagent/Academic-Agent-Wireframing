export type AgentId = "skill" | "interview" | "academic" | "viva" | "profile";

export type Status = "on-track" | "needs-work" | "critical-gap" | "overdue";

export type SubTopic = { name: string; score: number };

export type Topic = {
  name: string;
  tags: string;
  measuredBy: string;
  score: number;
  target: number;
  subtopics?: SubTopic[];
};

export type Category = {
  id: string;
  label: string;
  shortLabel: string;
  weight: number; // percent, sums to 100 across all categories
  description: string;
  agents: AgentId[];
  primaryRoute: string;
  colorVar: string; // CSS var for the dot
};

export const CATEGORIES: Category[] = [
  {
    id: "technical",
    label: "Technical foundations",
    shortLabel: "Technical",
    weight: 35,
    description: "Core CS knowledge — DSA, programming, databases, systems.",
    agents: ["skill", "academic"],
    primaryRoute: "/skill/dashboard",
    colorVar: "var(--chart-1)",
  },
  {
    id: "aptitude",
    label: "Aptitude & reasoning",
    shortLabel: "Aptitude",
    weight: 25,
    description: "Quant, logical, verbal and data-interpretation fluency.",
    agents: ["skill"],
    primaryRoute: "/skill/assessments",
    colorVar: "var(--chart-2)",
  },
  {
    id: "communication",
    label: "Communication skills",
    shortLabel: "Communication",
    weight: 15,
    description: "How clearly you speak, write and present in interview settings.",
    agents: ["interview", "viva"],
    primaryRoute: "/interview/dashboard",
    colorVar: "var(--chart-3)",
  },
  {
    id: "behavioral",
    label: "Behavioral & personality",
    shortLabel: "Behavioral",
    weight: 10,
    description: "Confidence, problem-solving mindset, teamwork and ownership.",
    agents: ["interview"],
    primaryRoute: "/interview/practice",
    colorVar: "var(--chart-4)",
  },
  {
    id: "profile",
    label: "Profile & credentials",
    shortLabel: "Profile",
    weight: 10,
    description: "Academic record, resume, online presence and certifications.",
    agents: ["profile", "academic"],
    primaryRoute: "/readiness/profile",
    colorVar: "var(--chart-5)",
  },
  {
    id: "placement",
    label: "Placement readiness",
    shortLabel: "Placement",
    weight: 5,
    description: "Company research, mock practice and process awareness.",
    agents: ["interview", "profile"],
    primaryRoute: "/interview/mock",
    colorVar: "var(--chart-1)",
  },
];

export type CategoryScore = {
  current: number;
  target: number;
  topics: Topic[];
  lastUpdated: string;
  history?: number[]; // length === MONTHS.length, last value === current
};

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May"] as const;

export const HISTORY: Record<string, number[]> = {
  technical: [38, 41, 43, 44, 45],
  aptitude: [44, 46, 48, 50, 51],
  communication: [55, 60, 64, 68, 72],
  behavioral: [48, 50, 53, 56, 58],
  profile: [50, 55, 60, 64, 68],
  placement: [22, 24, 26, 28, 30],
};

export const mockReadiness: Record<string, CategoryScore> = {
  technical: {
    current: 45,
    target: 80,
    lastUpdated: "Today",
    topics: [
      {
        name: "Data structures & algorithms",
        tags: "Arrays, trees, graphs, DP",
        measuredBy: "Coding test",
        score: 42,
        target: 80,
        subtopics: [
          { name: "Arrays & strings", score: 56 },
          { name: "Linked lists", score: 50 },
          { name: "Trees & graphs", score: 38 },
          { name: "Dynamic programming", score: 30 },
          { name: "Sorting algorithms", score: 48 },
          { name: "Recursion", score: 35 },
        ],
      },
      {
        name: "Programming proficiency",
        tags: "Python, OOP concepts",
        measuredBy: "Coding round",
        score: 61,
        target: 85,
        subtopics: [
          { name: "Python fundamentals", score: 72 },
          { name: "OOP principles", score: 65 },
          { name: "Time complexity", score: 48 },
          { name: "Space complexity", score: 60 },
        ],
      },
      { name: "DBMS & SQL", tags: "Queries, normalisation", measuredBy: "Written/Verbal", score: 55, target: 80 },
      { name: "Operating systems", tags: "Process, memory, scheduling", measuredBy: "Verbal", score: 48, target: 75 },
      { name: "Computer networks", tags: "OSI, TCP/IP, protocols", measuredBy: "Verbal", score: 52, target: 75 },
      { name: "System design basics", tags: "Architecture, scalability", measuredBy: "Interview", score: 32, target: 70 },
      { name: "Cloud & DevOps basics", tags: "AWS, CI/CD, containers", measuredBy: "Resume + verbal", score: 38, target: 70 },
      { name: "AI/ML awareness", tags: "ML lifecycle, AI tools", measuredBy: "Aptitude + verbal", score: 35, target: 70 },
    ],
  },
  aptitude: {
    current: 51,
    target: 80,
    lastUpdated: "2 days ago",
    topics: [
      {
        name: "Quantitative aptitude",
        tags: "Arithmetic, percentages, ratios",
        measuredBy: "Online test",
        score: 48,
        target: 80,
        subtopics: [
          { name: "Number systems", score: 55 },
          { name: "Percentages & ratios", score: 50 },
          { name: "Time, speed & distance", score: 42 },
          { name: "Work & time", score: 45 },
          { name: "Probability", score: 40 },
        ],
      },
      { name: "Logical reasoning", tags: "Patterns, sequences, deduction", measuredBy: "Online test", score: 58, target: 80 },
      { name: "Verbal ability", tags: "English grammar, comprehension", measuredBy: "Online test", score: 65, target: 80 },
      { name: "Data interpretation", tags: "Tables, charts, graphs", measuredBy: "Online test", score: 44, target: 75 },
      { name: "Speed & accuracy", tags: "Test-taking strategy", measuredBy: "Mock tests", score: 42, target: 75 },
    ],
  },
  communication: {
    current: 72,
    target: 65,
    lastUpdated: "Yesterday",
    topics: [
      { name: "Spoken English fluency", tags: "Clarity, pace, articulation", measuredBy: "GD + interview", score: 75, target: 70 },
      { name: "Group discussion", tags: "Initiation, content, listening", measuredBy: "GD round", score: 68, target: 65 },
      { name: "Interview communication", tags: "STAR method, structuring", measuredBy: "HR interview", score: 70, target: 70 },
      { name: "Written communication", tags: "Email, reports", measuredBy: "Written test", score: 78, target: 65 },
    ],
  },
  behavioral: {
    current: 58,
    target: 75,
    lastUpdated: "3 days ago",
    topics: [
      { name: "Confidence & presence", tags: "Body language, composure", measuredBy: "Interview + GD", score: 52, target: 75 },
      { name: "Problem-solving mindset", tags: "Structured thinking", measuredBy: "Technical interview", score: 60, target: 75 },
      { name: "Teamwork & collaboration", tags: "Projects, internship evidence", measuredBy: "HR interview", score: 70, target: 80 },
      { name: "Initiative & ownership", tags: "Clubs, events, projects", measuredBy: "Resume + interview", score: 50, target: 70 },
    ],
  },
  profile: {
    current: 68,
    target: 60,
    lastUpdated: "5 days ago",
    topics: [
      { name: "Academic record (CGPA)", tags: "Consistency across college", measuredBy: "Resume screening", score: 78, target: 70 },
      { name: "Resume quality", tags: "ATS-ready, achievement-focused", measuredBy: "Screening round", score: 65, target: 60 },
      { name: "LinkedIn & digital presence", tags: "Profile completeness", measuredBy: "Pre-interview", score: 60, target: 55 },
      { name: "Certifications", tags: "Industry-recognised add-ons", measuredBy: "Resume + verbal", score: 55, target: 55 },
    ],
  },
  placement: {
    current: 30,
    target: 70,
    lastUpdated: "1 week ago",
    topics: [
      { name: "Company research habit", tags: "Business model, culture fit", measuredBy: "HR interview", score: 30, target: 70 },
      { name: "Mock interview practice", tags: "Rounds completed", measuredBy: "Observable", score: 20, target: 70 },
      { name: "Placement process awareness", tags: "Drive registrations, rules", measuredBy: "Orientation", score: 45, target: 70 },
    ],
  },
};

// Toggle agents to demo locked categories.
export const enabledAgents: Set<AgentId> = new Set([
  "skill",
  "interview",
  "academic",
  "profile",
  "viva",
]);

// Demo-only override: force these categories to render as locked in the UI.
export const LOCKED_DEMO: Set<string> = new Set(["aptitude"]);

export function isLocked(c: Category): boolean {
  if (LOCKED_DEMO.has(c.id)) return true;
  return !c.agents.some((a) => enabledAgents.has(a));
}

export function ragColor(current: number, target: number): string {
  if (current >= target) return "#10b981"; // green — at/above target
  if (current >= target * 0.75) return "#f59e0b"; // amber — close to target
  return "#ef4444"; // red — significant gap
}


export function getStatus(score: number): Status {
  if (score >= 70) return "on-track";
  if (score >= 50) return "needs-work";
  if (score >= 35) return "critical-gap";
  return "overdue";
}

export const STATUS_LABEL: Record<Status, string> = {
  "on-track": "On track",
  "needs-work": "Needs work",
  "critical-gap": "Critical gap",
  "overdue": "Overdue",
};

export function statusClasses(status: Status): string {
  switch (status) {
    case "on-track":
      return "bg-emerald-500/15 text-emerald-500 border-emerald-500/30";
    case "needs-work":
      return "bg-amber-500/15 text-amber-500 border-amber-500/30";
    case "critical-gap":
      return "bg-orange-500/15 text-orange-500 border-orange-500/30";
    case "overdue":
      return "bg-destructive/15 text-destructive border-destructive/30";
  }
}

export function scoreColorClass(score: number): string {
  const s = getStatus(score);
  if (s === "on-track") return "text-emerald-500";
  if (s === "needs-work") return "text-amber-500";
  if (s === "critical-gap") return "text-orange-500";
  return "text-destructive";
}

export type RoleId = "general" | "swe" | "data" | "ml" | "pm" | "devops";

export const ROLE_OPTIONS: { id: RoleId; label: string; blurb: string }[] = [
  { id: "general", label: "General", blurb: "Balanced CS engineering profile" },
  { id: "swe", label: "Software Engineer", blurb: "Product SWE at a top tech company" },
  { id: "data", label: "Data Analyst / Scientist", blurb: "Analytics, SQL, statistics, storytelling" },
  { id: "ml", label: "ML / AI Engineer", blurb: "Applied ML, math foundations, MLOps" },
  { id: "pm", label: "Product Manager (APM)", blurb: "Product sense, comms, business acumen" },
  { id: "devops", label: "DevOps / Cloud Engineer", blurb: "Cloud, CI/CD, systems, reliability" },
];

// Per-role targets and current-score deltas by category id.
// current = baseCurrent + delta (clamped 0..100); target = per-role target.
export const ROLE_PROFILES: Record<RoleId, Record<string, { target: number; delta: number }>> = {
  general: { technical: { target: 80, delta: 0 }, aptitude: { target: 80, delta: 0 }, communication: { target: 65, delta: 0 }, behavioral: { target: 75, delta: 0 }, profile: { target: 60, delta: 0 }, placement: { target: 70, delta: 0 } },
  swe: { technical: { target: 90, delta: 2 }, aptitude: { target: 75, delta: 0 }, communication: { target: 70, delta: -2 }, behavioral: { target: 75, delta: 0 }, profile: { target: 70, delta: 3 }, placement: { target: 80, delta: -4 } },
  data: { technical: { target: 80, delta: -4 }, aptitude: { target: 90, delta: 6 }, communication: { target: 75, delta: 2 }, behavioral: { target: 70, delta: 0 }, profile: { target: 70, delta: 2 }, placement: { target: 70, delta: -3 } },
  ml: { technical: { target: 92, delta: -6 }, aptitude: { target: 88, delta: 3 }, communication: { target: 65, delta: -4 }, behavioral: { target: 70, delta: -2 }, profile: { target: 75, delta: 4 }, placement: { target: 70, delta: -5 } },
  pm: { technical: { target: 60, delta: 8 }, aptitude: { target: 80, delta: 4 }, communication: { target: 90, delta: 6 }, behavioral: { target: 90, delta: 4 }, profile: { target: 80, delta: 5 }, placement: { target: 80, delta: -2 } },
  devops: { technical: { target: 85, delta: -2 }, aptitude: { target: 70, delta: 2 }, communication: { target: 65, delta: -3 }, behavioral: { target: 75, delta: 0 }, profile: { target: 70, delta: 3 }, placement: { target: 70, delta: -5 } },
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function getRoleScore(categoryId: string, roleId: RoleId = "general"): { current: number; target: number } {
  const base = mockReadiness[categoryId];
  const profile = ROLE_PROFILES[roleId]?.[categoryId] ?? { target: base.target, delta: 0 };
  const cat = CATEGORIES.find((c) => c.id === categoryId);
  const locked = cat ? isLocked(cat) : false;
  return {
    current: locked ? 0 : clamp(base.current + profile.delta),
    target: profile.target,
  };
}

export function getOverallScore(roleId: RoleId = "general") {
  let curWeighted = 0;
  let tgtWeighted = 0;
  let totalWeight = 0;
  for (const c of CATEGORIES) {
    const { current, target } = getRoleScore(c.id, roleId);
    curWeighted += current * c.weight;
    tgtWeighted += target * c.weight;
    totalWeight += c.weight;
  }
  return {
    current: Math.round(curWeighted / totalWeight),
    target: Math.round(tgtWeighted / totalWeight),
  };
}

export const AGENT_LABEL: Record<AgentId, string> = {
  skill: "Skill Agent",
  interview: "Interview Agent",
  academic: "Academic Agent",
  viva: "Viva Agent",
  profile: "Profile",
};

// Derive top gap chips from low-scoring sub-topics + topics across all categories.
export function getTopGaps(limit = 9, roleId: RoleId = "general"): { label: string; gap: number }[] {
  const items: { label: string; gap: number }[] = [];
  for (const c of CATEGORIES) {
    const s = mockReadiness[c.id];
    if (isLocked(c)) continue;
    const roleTarget = ROLE_PROFILES[roleId]?.[c.id]?.target ?? s.target;
    for (const t of s.topics) {
      const topicTarget = Math.round((t.target / s.target) * roleTarget);
      if (t.subtopics?.length) {
        for (const st of t.subtopics) {
          items.push({ label: st.name, gap: Math.max(0, topicTarget - st.score) });
        }
      } else {
        items.push({ label: t.name, gap: Math.max(0, topicTarget - t.score) });
      }
    }
  }
  return items.sort((a, b) => b.gap - a.gap).slice(0, limit);
}

