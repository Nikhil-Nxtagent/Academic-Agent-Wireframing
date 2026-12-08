import { getAcademicSubjectDetail } from "./subject-detail";

export type BloomAxis =
  | "Remember"
  | "Understand"
  | "Apply"
  | "Analyze"
  | "Evaluate";

export const BLOOM_AXES: BloomAxis[] = [
  "Remember",
  "Understand",
  "Apply",
  "Analyze",
  "Evaluate",
];

export const BLOOM_TARGETS: Record<BloomAxis, number> = {
  Remember: 80,
  Understand: 70,
  Apply: 80,
  Analyze: 65,
  Evaluate: 60,
};

export const BLOOM_DESCRIPTIONS: Record<BloomAxis, string> = {
  Remember: "Remembering the basic facts, definitions, and ideas.",
  Understand: "Understanding what those ideas mean in simple terms.",
  Apply: "Using what you learned to solve normal problems.",
  Analyze: "Breaking a problem into parts and seeing how they connect.",
  Evaluate: "Comparing options and picking the better one with reasons.",
};

// Short verb hints used in coaching copy
export const BLOOM_VERBS: Record<BloomAxis, string> = {
  Remember: "recall",
  Understand: "explain",
  Apply: "solve",
  Analyze: "break down",
  Evaluate: "judge trade-offs on",
};

// Deterministic per-axis offsets relative to subject avg, so the chart looks
// realistic (declining from Remember to Evaluate) but stays stable per subject.
const AXIS_OFFSET: Record<BloomAxis, number> = {
  Remember: 10,
  Understand: 2,
  Apply: -4,
  Analyze: -14,
  Evaluate: -22,
};

function hashSeed(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export type BloomDatum = { axis: BloomAxis; value: number; target: number };

export function getAcademicBloomRadar(subjectId: string): BloomDatum[] {
  const detail = getAcademicSubjectDetail(subjectId);
  const avg = detail?.avgScore ?? 0;

  if (!avg) {
    return BLOOM_AXES.map((axis) => ({ axis, value: 0, target: BLOOM_TARGETS[axis] }));
  }

  const seed = hashSeed(subjectId);
  return BLOOM_AXES.map((axis, i) => {
    const jitter = ((seed >> (i * 3)) % 7) - 3; // -3..+3
    const raw = avg + AXIS_OFFSET[axis] + jitter;
    const value = Math.max(0, Math.min(100, Math.round(raw)));
    return { axis, value, target: BLOOM_TARGETS[axis] };
  });
}

export type BloomStatus = "on-track" | "close" | "gap";

export function getBloomStatus(d: BloomDatum): BloomStatus {
  const delta = d.value - d.target;
  if (delta >= 0) return "on-track";
  if (delta >= -5) return "close";
  return "gap";
}

export function getWeakestAxis(subjectId: string): BloomAxis {
  const data = getAcademicBloomRadar(subjectId);
  let worst = data[0];
  for (const d of data) {
    if (d.value - d.target < worst.value - worst.target) worst = d;
  }
  return worst.axis;
}

export function getBloomOverall(subjectId: string): number {
  const data = getAcademicBloomRadar(subjectId);
  const sum = data.reduce((a, d) => a + d.value, 0);
  return Math.round(sum / data.length);
}

export type BloomSignal = {
  headline: string;
  detail: string;
  wrongRecent: number; // last N wrong at this tier
  wrongTotal: number;
};

export function getBloomSignal(
  subjectId: string,
  axis: BloomAxis,
): BloomSignal {
  const data = getAcademicBloomRadar(subjectId);
  const d = data.find((x) => x.axis === axis)!;
  const seed = hashSeed(subjectId + axis);
  const status = getBloomStatus(d);

  const wrongTotal = 5;
  // Higher-order tiers with a gap → more wrongs
  const base =
    status === "gap" ? 3 : status === "close" ? 2 : 1;
  const wrongRecent = Math.min(wrongTotal, base + (seed % 2));

  const headline =
    status === "on-track"
      ? `You're above target on "${axis}" — a reliable strength.`
      : status === "close"
        ? ""
        : `"${axis}" is your weakest tier — this is where wrong answers cluster.`;

  return { headline, detail: "", wrongRecent, wrongTotal };
}

export type BloomAction = {
  label: string;
  href: string;
  hint: string;
};

export function getBloomNextActions(
  subjectId: string,
  axis: BloomAxis,
): BloomAction[] {
  const detail = getAcademicSubjectDetail(subjectId);
  const base = `/academic/dashboard/${subjectId}`;
  const status = getBloomStatus(
    getAcademicBloomRadar(subjectId).find((d) => d.axis === axis)!,
  );

  // Anchor to the weakest chapter (lowest non-zero avgScore), else first attempted
  const weakestChapter =
    detail?.chapters
      .filter((c) => c.avgScore > 0)
      .sort((a, b) => a.avgScore - b.avgScore)[0] ?? detail?.chapters[0];

  const chapterLabel = weakestChapter?.name ?? "your active chapter";
  const verb = BLOOM_VERBS[axis];

  return [
    {
      label: `Practice 5 ${axis.toLowerCase()}-tier questions`,
      href: `${base}/practice`,
      hint:
        status === "on-track"
          ? `Quick warm-up to keep ${axis.toLowerCase()} sharp.`
          : `Targeted set drawn from ${chapterLabel}.`,
    },
    {
      label: `Ask AI Tutor to walk through a ${axis.toLowerCase()} problem`,
      href: `${base}/tutor`,
      hint: `Tutor loads context from ${chapterLabel} and shows how to ${verb} it step-by-step.`,
    },
    {
      label: `Review learning material for ${chapterLabel}`,
      href: `${base}/study`,
      hint: `Jump to notes and walkthroughs tied to ${axis.toLowerCase()}-tier skills.`,
    },
  ];
}
