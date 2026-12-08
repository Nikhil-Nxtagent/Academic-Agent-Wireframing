import { CATEGORIES, mockReadiness, isLocked, type Category } from "./readiness-data";
import type { AgentKey } from "@/components/calendar/mock-data";

export type NextAction = {
  id: string;
  pillarId: string;
  pillarLabel: string;
  agent: AgentKey;
  agentLabel: string;
  title: string;
  rationale: string;
  durationMin: number;
  expectedLiftPct: number;
  suggestedSlot: string; // e.g. "Tomorrow · 6:00 PM"
  suggestedDayOffset: number;
  suggestedTime: string; // e.g. "6:00 PM"
  route: string;
  sourceTopic: string;
};

const SLOT_POOL: { label: string; dayOffset: number; time: string }[] = [
  { label: "Tomorrow · 6:00 PM", dayOffset: 1, time: "6:00 PM" },
  { label: "Tomorrow · 8:00 AM", dayOffset: 1, time: "8:00 AM" },
  { label: "In 2 days · 5:00 PM", dayOffset: 2, time: "5:00 PM" },
  { label: "This weekend · 10:00 AM", dayOffset: 3, time: "10:00 AM" },
  { label: "In 3 days · 7:00 PM", dayOffset: 3, time: "7:00 PM" },
];

// Map readiness category -> driving agent + agent label + base route
const PILLAR_AGENT: Record<
  string,
  { agent: AgentKey; agentLabel: string; route: string }
> = {
  technical: { agent: "skill", agentLabel: "Skill Agent", route: "/skill/practice" },
  aptitude: { agent: "skill", agentLabel: "Skill Agent", route: "/skill/assessments" },
  communication: { agent: "interview", agentLabel: "Interview Agent", route: "/interview/practice" },
  behavioral: { agent: "interview", agentLabel: "Interview Agent", route: "/interview/practice" },
  profile: { agent: "academic", agentLabel: "Profile", route: "/readiness/profile" },
  placement: { agent: "interview", agentLabel: "Interview Agent", route: "/interview/mock" },
};

// Per-pillar action templates. {topic} is replaced with the weakest sub-topic.
const TEMPLATES: Record<string, { title: (t: string) => string; durationMin: number }[]> = {
  technical: [
    { title: (t) => `Practice 10 ${t} problems`, durationMin: 60 },
    { title: (t) => `Take a ${t} diagnostic quiz`, durationMin: 30 },
    { title: (t) => `Watch a ${t} crash course`, durationMin: 45 },
  ],
  aptitude: [
    { title: (t) => `Solve 20 ${t} questions (timed)`, durationMin: 30 },
    { title: (t) => `Review ${t} formulas & shortcuts`, durationMin: 25 },
    { title: (t) => `Take a ${t} mock test`, durationMin: 45 },
  ],
  communication: [
    { title: (t) => `Record a 2-min answer on ${t}`, durationMin: 15 },
    { title: (t) => `Join a ${t} drill session`, durationMin: 30 },
    { title: (t) => `Get feedback on a ${t} clip`, durationMin: 20 },
  ],
  behavioral: [
    { title: (t) => `Mock behavioral round on ${t}`, durationMin: 30 },
    { title: (t) => `Write 3 STAR stories for ${t}`, durationMin: 25 },
  ],
  profile: [
    { title: (t) => `Strengthen ${t} on your resume`, durationMin: 30 },
    { title: (t) => `Add evidence for ${t}`, durationMin: 20 },
  ],
  placement: [
    { title: (t) => `Run a ${t} mock interview`, durationMin: 45 },
    { title: (t) => `Research 3 target companies for ${t}`, durationMin: 30 },
  ],
};

function pickWeakItems(category: Category, n: number): { name: string; gap: number }[] {
  const s = mockReadiness[category.id];
  const items: { name: string; gap: number }[] = [];
  for (const t of s.topics) {
    if (t.subtopics?.length) {
      for (const st of t.subtopics) {
        items.push({ name: st.name, gap: Math.max(0, t.target - st.score) });
      }
    } else {
      items.push({ name: t.name, gap: Math.max(0, t.target - t.score) });
    }
  }
  return items.sort((a, b) => b.gap - a.gap).slice(0, n);
}

export function getActionsForCategory(category: Category): NextAction[] {
  if (isLocked(category)) return [];
  const templates = TEMPLATES[category.id] ?? [];
  const meta = PILLAR_AGENT[category.id];
  if (!meta || templates.length === 0) return [];
  const weak = pickWeakItems(category, templates.length);

  return weak.map((w, i) => {
    const tmpl = templates[i % templates.length];
    const slot = SLOT_POOL[i % SLOT_POOL.length];
    // Expected lift heuristic: bigger gap + bigger pillar weight = more lift.
    const lift = Math.max(2, Math.round((w.gap / 100) * category.weight * 0.6));
    return {
      id: `na-${category.id}-${i}`,
      pillarId: category.id,
      pillarLabel: category.label,
      agent: meta.agent,
      agentLabel: meta.agentLabel,
      title: tmpl.title(w.name),
      rationale: `${w.name} is ${w.gap} pts below target — your weakest signal in ${category.shortLabel}.`,
      durationMin: tmpl.durationMin,
      expectedLiftPct: lift,
      suggestedSlot: slot.label,
      suggestedDayOffset: slot.dayOffset,
      suggestedTime: slot.time,
      route: meta.route,
      sourceTopic: w.name,
    };
  });
}

export function getAllNextActions(): NextAction[] {
  return CATEGORIES.flatMap((c) => getActionsForCategory(c));
}

export function getTopActionsAcrossPillars(n = 3): NextAction[] {
  // Take the highest-lift action from each pillar, sorted by lift desc.
  const top: NextAction[] = [];
  for (const c of CATEGORIES) {
    const a = getActionsForCategory(c);
    if (a.length) top.push(a[0]);
  }
  return top.sort((a, b) => b.expectedLiftPct - a.expectedLiftPct).slice(0, n);
}
