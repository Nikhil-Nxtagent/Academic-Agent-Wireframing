import type { BloomAxisKey, Chapter, QuestionBloomLevel, QuestionItem, Topic } from "@/data/mockStore";

export const BLOOM_KEYS: BloomAxisKey[] = [
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
];

/** Question Bloom levels in BTL order (remember=BTL-1 … create=BTL-6). */
export const QUESTION_BLOOM_KEYS: QuestionBloomLevel[] = [...BLOOM_KEYS, "create"];
export const btlLabel = (b: QuestionBloomLevel) => `BTL-${QUESTION_BLOOM_KEYS.indexOf(b) + 1}`;
export const difficultyLabel = (d: QuestionItem["difficulty"]) => d.charAt(0).toUpperCase() + d.slice(1);
export const isSpoken = (q: Pick<QuestionItem, "viva" | "type">) => !!q.viva || q.type === "voice";

export const DIFFICULTIES: QuestionItem["difficulty"][] = ["easy", "medium", "hard"];

export const QUESTION_CSV_TEMPLATE = [
  "stem,type,options,correct,explanation,bloom,difficulty,marks,chapter,topic,tags",
  '"Which key uniquely identifies a row?",mcq,"Primary key|Foreign key|Index|View",1,"A primary key is unique and not null.",remember,easy,1,Foundations,"Data vs information","keys"',
].join("\n");

export function downloadFile(name: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsv(v: string) {
  return `"${String(v).replace(/"/g, '""')}"`;
}

export function questionsToCsv(questions: QuestionItem[], topics: Topic[], chapters: Chapter[]) {
  const rows = questions.map((q) =>
    [
      escapeCsv(q.stem),
      q.type,
      escapeCsv(q.options.join("|")),
      escapeCsv(q.correctIndexes.map((i) => i + 1).join("|")),
      escapeCsv(q.explanation ?? ""),
      q.bloomLevel,
      q.difficulty,
      String(q.marks),
      escapeCsv(chapters.find((c) => c.id === q.chapterId)?.name ?? ""),
      escapeCsv(topics.find((t) => t.id === q.topicId)?.name ?? ""),
      escapeCsv((q.tags ?? []).join("|")),
    ].join(","),
  );
  return [QUESTION_CSV_TEMPLATE.split("\n")[0], ...rows].join("\n");
}

/** Minimal RFC-4180 style splitter that understands quoted fields. */
function splitCsvLine(line: string) {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseQuestionCsv(
  text: string,
  topics: Topic[],
  chapters: Chapter[],
): Partial<QuestionItem>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const get = (name: string) => (idx(name) >= 0 ? (cells[idx(name)] ?? "") : "");
    const options = get("options").split("|").map((o) => o.trim()).filter(Boolean);
    const correct = get("correct")
      .split("|")
      .map((n) => Number(n.trim()) - 1)
      .filter((n) => Number.isInteger(n) && n >= 0);
    const chapterName = get("chapter").toLowerCase();
    const topicName = get("topic").toLowerCase();
    const chapter = chapters.find((c) => c.name.toLowerCase() === chapterName);
    const topic = topics.find((t) => t.name.toLowerCase() === topicName);
    const bloom = get("bloom").toLowerCase() as QuestionBloomLevel;
    const difficulty = get("difficulty").toLowerCase() as QuestionItem["difficulty"];

    return {
      stem: get("stem"),
      type: (get("type") || "mcq") as QuestionItem["type"],
      options,
      correctIndexes: correct.length ? correct : [0],
      explanation: get("explanation"),
      bloomLevel: QUESTION_BLOOM_KEYS.includes(bloom) ? bloom : "understand",
      difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : "medium",
      marks: Number(get("marks")) || 1,
      chapterId: chapter?.id ?? topic?.chapterId,
      topicId: topic?.id,
      tags: get("tags").split("|").map((t) => t.trim()).filter(Boolean),
      published: true,
    };
  });
}
