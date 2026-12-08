import type { Mode, ReportItem } from "./report-model";

export type ReportSearch = {
  q: string;
  subjects: string;
  chapters: string;
  band: string;
  range: string;
  kind: string;
  state: string;
  sort: string;
  view: string;
};

export const defaultSearch: ReportSearch = {
  q: "",
  subjects: "",
  chapters: "",
  band: "all",
  range: "all",
  kind: "all",
  state: "all",
  sort: "recent",
  view: "grid",
};

/** Route-level validator — permissive, values are clamped when used. */
export function validateReportSearch(
  input: Record<string, unknown>,
): Partial<ReportSearch> {
  const s = (k: keyof ReportSearch) =>
    typeof input[k] === "string" ? (input[k] as string) : defaultSearch[k];
  const raw: ReportSearch = {
    q: s("q").slice(0, 120),
    subjects: s("subjects"),
    chapters: s("chapters"),
    band: s("band"),
    range: s("range"),
    kind: s("kind"),
    state: s("state"),
    sort: s("sort"),
    view: s("view") === "list" ? "list" : "grid",
  };
  // Keep the URL clean: only non-default values are kept as search params.
  const out: Partial<ReportSearch> = {};
  for (const key of Object.keys(raw) as (keyof ReportSearch)[]) {
    if (raw[key] !== defaultSearch[key]) out[key] = raw[key];
  }
  return out;
}


export const toList = (v: string) => (v ? v.split(",").filter(Boolean) : []);
export const fromList = (v: string[]) => v.join(",");

export const SORTS = [
  { value: "recent", label: "Most recent" },
  { value: "oldest", label: "Oldest first" },
  { value: "high", label: "Highest score" },
  { value: "low", label: "Lowest score" },
  { value: "improved", label: "Biggest improvement" },
  { value: "dropped", label: "Biggest drop" },
  { value: "subject", label: "Subject A–Z" },
] as const;

export const BANDS = [
  { value: "all", label: "All scores" },
  { value: "strong", label: "Strong (70%+)" },
  { value: "developing", label: "Developing (45–69%)" },
  { value: "weak", label: "Needs work (<45%)" },
] as const;

export const RANGES = [
  { value: "all", label: "All time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;

export const STATES = [
  { value: "all", label: "All attempts" },
  { value: "first", label: "First attempts" },
  { value: "repeat", label: "Repeat attempts" },
  { value: "improved", label: "Improved" },
  { value: "declined", label: "Declined" },
] as const;

export function kindOptions(mode: Mode) {
  return mode === "assessments"
    ? [
        { value: "all", label: "All types" },
        { value: "Assessment", label: "Assessment" },
        { value: "Viva voce", label: "Viva voce" },
      ]
    : [
        { value: "all", label: "All difficulties" },
        { value: "Easy", label: "Easy" },
        { value: "Mixed", label: "Mixed" },
        { value: "Hard", label: "Hard" },
      ];
}

export function bandOf(score: number) {
  if (score >= 70) return "strong";
  if (score >= 45) return "developing";
  return "weak";
}

export function applyFilters(items: ReportItem[], search: ReportSearch): ReportItem[] {
  const q = search.q.trim().toLowerCase();
  const subjects = new Set(toList(search.subjects));
  const chapters = new Set(toList(search.chapters));
  const cutoff =
    search.range === "all" ? null : Date.now() - Number(search.range) * 86400000;

  const filtered = items.filter((r) => {
    if (q) {
      const hay = `${r.title} ${r.subjectName} ${r.subjectCode} ${r.chapterName} ${
        r.topicName ?? ""
      }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (subjects.size && !subjects.has(r.subjectId)) return false;
    if (chapters.size && !chapters.has(r.chapterName)) return false;
    if (search.band !== "all" && bandOf(r.score) !== search.band) return false;
    if (cutoff !== null && r.timestamp < cutoff) return false;
    if (search.kind !== "all") {
      const value = r.mode === "assessments" ? r.kind : (r.difficulty ?? "");
      if (!value.toLowerCase().includes(search.kind.toLowerCase())) return false;
    }
    if (search.state === "first" && r.attemptNo !== 1) return false;
    if (search.state === "repeat" && r.attemptNo === 1) return false;
    if (search.state === "improved" && !(r.delta !== null && r.delta > 0)) return false;
    if (search.state === "declined" && !(r.delta !== null && r.delta < 0)) return false;
    return true;
  });

  const sorted = [...filtered];
  switch (search.sort) {
    case "oldest":
      sorted.sort((a, b) => a.timestamp - b.timestamp);
      break;
    case "high":
      sorted.sort((a, b) => b.score - a.score);
      break;
    case "low":
      sorted.sort((a, b) => a.score - b.score);
      break;
    case "improved":
      sorted.sort((a, b) => (b.delta ?? -999) - (a.delta ?? -999));
      break;
    case "dropped":
      sorted.sort((a, b) => (a.delta ?? 999) - (b.delta ?? 999));
      break;
    case "subject":
      sorted.sort(
        (a, b) =>
          a.subjectName.localeCompare(b.subjectName) || b.timestamp - a.timestamp,
      );
      break;
    default:
      sorted.sort((a, b) => b.timestamp - a.timestamp);
  }
  return sorted;
}

export function activeFilterCount(search: ReportSearch): number {
  let n = 0;
  if (search.q.trim()) n++;
  n += toList(search.subjects).length ? 1 : 0;
  n += toList(search.chapters).length ? 1 : 0;
  if (search.band !== "all") n++;
  if (search.range !== "all") n++;
  if (search.kind !== "all") n++;
  if (search.state !== "all") n++;
  return n;
}
