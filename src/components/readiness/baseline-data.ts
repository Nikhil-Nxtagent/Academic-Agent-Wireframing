export type BaselineStatus = "completed" | "in_progress" | "upcoming";

export type BaselineAssessmentResult = {
  id: "personality" | "technical";
  scorePct: number | null;
  completedAt: string | null;
};

export type Baseline = {
  id: string;
  number: number;
  label: string; // "Baseline #1"
  startDate: string; // ISO
  dueDate: string;
  completedDate: string | null;
  status: BaselineStatus;
  scores: {
    overall: number;
    technical: number;
    professional: number;
    personality: number;
  };
  assessments: BaselineAssessmentResult[];
};

export const BASELINES: Baseline[] = [
  {
    id: "b1",
    number: 1,
    label: "Baseline #1",
    startDate: "2026-01-01",
    dueDate: "2026-01-31",
    completedDate: "2026-01-22",
    status: "completed",
    scores: { overall: 50, technical: 49, professional: 51, personality: 70 },
    assessments: [
      { id: "personality", scorePct: 70, completedAt: "2026-01-15" },
      { id: "technical", scorePct: 49, completedAt: "2026-01-22" },
    ],
  },
  {
    id: "b2",
    number: 2,
    label: "Baseline #2",
    startDate: "2026-04-01",
    dueDate: "2026-04-30",
    completedDate: "2026-04-18",
    status: "completed",
    scores: { overall: 55, technical: 55, professional: 55, personality: 75 },
    assessments: [
      { id: "personality", scorePct: 75, completedAt: "2026-04-10" },
      { id: "technical", scorePct: 55, completedAt: "2026-04-18" },
    ],
  },
  {
    id: "b3",
    number: 3,
    label: "Baseline #3",
    startDate: "2026-05-01",
    dueDate: "2026-05-31",
    completedDate: null,
    status: "in_progress",
    scores: { overall: 62, technical: 60, professional: 64, personality: 78 },
    assessments: [
      { id: "personality", scorePct: 78, completedAt: "2026-05-08" },
      { id: "technical", scorePct: null, completedAt: null },
    ],
  },
];

export function getActiveBaseline(): Baseline {
  return (
    BASELINES.find((b) => b.status !== "completed") ??
    BASELINES[BASELINES.length - 1]
  );
}

export function getCompletedBaselines(): Baseline[] {
  return BASELINES.filter((b) => b.status === "completed");
}

export function getOrderedBaselines(): Baseline[] {
  return [...BASELINES].sort((a, b) => a.number - b.number);
}

export function getDelta(current: number, previous?: number): number | null {
  if (previous == null) return null;
  return current - previous;
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });
}
