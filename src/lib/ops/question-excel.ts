import type { QuestionBloomLevel, QuestionItem, QuestionType } from "@/data/mockStore";
import { QUESTION_BLOOM_KEYS } from "@/components/ops/subject/question-io";
import { isOptionType, validateQuestion, type QuestionDraft } from "./question-rules";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
export const EXCEL_COLUMNS = [
  "Questions", "Response Type", "BTL Level", "Difficulty", "Marks", "Explanation",
  ...OPTION_LETTERS.map((l) => `Option ${l}`),
  "Correct Options", "Scoring", "Answer", "Tips", "TTS Suitable Questions", "Subtopic", "Prerequisites", "Technical terms",
];
export const MAX_IMPORT_ROWS = 500;

export const RESPONSE_TYPES: Record<string, QuestionType> = {
  MCQ_SINGLE: "mcq",
  MCQ_MULTIPLE: "multi",
  VIDEO: "video",
  TEXT: "short",
  TRUE_FALSE: "truefalse",
  ESSAY: "essay",
  CODE: "code",
  VOICE: "voice",
};

export interface ImportTarget {
  subjectId: string;
  bank: NonNullable<QuestionItem["bank"]>;
  chapterId: string;
  topicId: string;
  published: boolean;
}
export interface RowError { row: number; reason: string }

const cell = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const list = (v: string) => v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

/**
 * Turns sheet rows (first row = headings) into questions. Every row is checked with the
 * question-form rules; `errors` lists the Excel row number and reason for each bad row.
 * Text is kept exactly as typed (any language or symbols).
 */
export function rowsToQuestions(rows: unknown[][], target: ImportTarget): { drafts: QuestionDraft[]; errors: RowError[] } {
  const header = (rows[0] ?? []).map((h) => cell(h).trim().toLowerCase());
  const missing = EXCEL_COLUMNS.filter((c) => !header.includes(c.toLowerCase()));
  if (missing.length) return { drafts: [], errors: [{ row: 1, reason: `Missing column${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}` }] };
  const body = rows
    .slice(1)
    .map((cells, i) => ({ cells, row: i + 2 }))
    .filter((r) => r.cells.some((c) => cell(c).trim()));
  if (body.length === 0) return { drafts: [], errors: [{ row: 2, reason: "No questions found in the file" }] };
  if (body.length > MAX_IMPORT_ROWS) {
    return { drafts: [], errors: [{ row: 1, reason: `The file has ${body.length} rows; the limit is ${MAX_IMPORT_ROWS}` }] };
  }

  const drafts: QuestionDraft[] = [];
  const errors: RowError[] = [];
  for (const { cells, row } of body) {
    const get = (name: string) => cell(cells[header.indexOf(name.toLowerCase())]);
    const reasons: string[] = [];

    const typeKey = get("Response Type").trim().toUpperCase();
    const type = RESPONSE_TYPES[typeKey];
    if (!type) reasons.push(`Response Type must be one of ${Object.keys(RESPONSE_TYPES).join(", ")}`);

    const btlParts = list(get("BTL Level"));
    const levels: QuestionBloomLevel[] = [];
    for (const p of btlParts) {
      const m = /^(?:BTL-?)?([1-6])$/i.exec(p);
      if (!m) reasons.push(`BTL Level "${p}" must be 1–6`);
      else levels.push(QUESTION_BLOOM_KEYS[Number(m[1]) - 1]!);
    }

    const diff = get("Difficulty").trim().toUpperCase();
    if (!["EASY", "MEDIUM", "HARD"].includes(diff)) reasons.push("Difficulty must be EASY, MEDIUM or HARD");

    const marks = Number(get("Marks"));
    const optionCells = OPTION_LETTERS.map((l) => get(`Option ${l}`));
    let filled = OPTION_LETTERS.map((l, i) => ({ l: l as string, text: optionCells[i]! })).filter((o) => o.text.trim());
    const correctLetters = list(get("Correct Options")).map((x) => x.toUpperCase());
    const optionType = !!type && isOptionType(type);
    if (type === "truefalse" && filled.length === 0) filled = [{ l: "A", text: "True" }, { l: "B", text: "False" }];
    if (type && !optionType && (filled.length > 0 || correctLetters.length > 0)) {
      reasons.push(`${typeKey} questions can't have options`);
    }
    const correctIndexes: number[] = [];
    if (optionType) {
      for (const c of correctLetters) {
        const idx = filled.findIndex((o) => o.l === c);
        if (idx < 0) reasons.push(`Correct option ${c} is not a filled option`);
        else if (!correctIndexes.includes(idx)) correctIndexes.push(idx);
      }
    }

    const scoring = get("Scoring").trim().toUpperCase();
    let marking: QuestionItem["marking"];
    if (scoring && target.bank === "practice") {
      if (type && type !== "multi") reasons.push("Scoring is only for MCQ_MULTIPLE");
      else if (scoring !== "FULL" && scoring !== "PARTIAL") reasons.push("Scoring must be FULL or PARTIAL");
      else marking = scoring === "FULL" ? "full" : "partial";
    }

    const draft: QuestionDraft = {
      subjectId: target.subjectId,
      bank: target.bank,
      chapterId: target.chapterId,
      topicId: target.topicId,
      type: type ?? "mcq",
      stem: get("Questions"),
      options: optionType ? filled.map((o) => o.text) : [],
      correctIndexes,
      explanation: get("Explanation"),
      bloomLevel: levels[0] as QuestionBloomLevel,
      bloomLevels: levels,
      difficulty: diff.toLowerCase() as QuestionItem["difficulty"],
      marks,
      tags: [],
      published: target.published,
      answerText: get("Answer") || undefined,
      tips: get("Tips").split(/\r?\n/).filter((t) => t.trim()),
      ttsText: get("TTS Suitable Questions") || undefined,
      subtopic: get("Subtopic") || undefined,
      prerequisites: list(get("Prerequisites")),
      technicalTerms: list(get("Technical terms")),
      marking,
    };
    // Row-level reasons already cover type / BTL / difficulty; skip the form's duplicates of those.
    const skip = (e: string) =>
      (!type && /option|type/i.test(e)) || (e.includes("BTL") && reasons.some((r) => r.includes("BTL"))) || e === "Pick a difficulty";
    const { clean, errors: formErrors } = validateQuestion(draft, { bankRules: true, requireRubric: false });
    reasons.push(...formErrors.filter((e) => !skip(e)));
    if (reasons.length) errors.push({ row, reason: reasons.join("; ") });
    else if (clean) drafts.push(clean);
  }
  return errors.length ? { drafts: [], errors } : { drafts, errors };
}

/** Reads the first sheet of an Excel file into rows. The file itself is never stored. */
export async function readExcelRows(file: File): Promise<unknown[][]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0] ?? ""];
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "", blankrows: true, raw: true });
}

export async function downloadExcelTemplate() {
  const XLSX = await import("xlsx");
  const blank = (n: number) => Array.from({ length: n }, () => "");
  const rows = [
    EXCEL_COLUMNS,
    ["Which key uniquely identifies a row?", "MCQ_SINGLE", "1", "EASY", 1, "A primary key is unique and not null.", "Primary key", "Foreign key", "Index", "View", ...blank(4), "A", "", "", "", "Which key uniquely identifies a row?", "Keys", "Tables", "Primary key"],
    ["Which of these are DDL commands?", "MCQ_MULTIPLE", "2,3", "MEDIUM", 2, "CREATE and ALTER change structure.", "CREATE", "ALTER", "SELECT", "UPDATE", ...blank(4), "A,B", "PARTIAL", "", "", "", "", "", ""],
    ["Explain normalisation in your own words.", "TEXT", "2", "MEDIUM", 5, "", ...blank(8), "", "", "Normalisation removes redundancy by splitting tables.", "Mention redundancy\nGive one example", "", "Normal forms", "Tables, Keys", "1NF, 2NF"],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Questions");
  XLSX.writeFile(wb, "question-template.xlsx");
}

/** Title of a published assessment that draws from this bucket (its papers must not change), if any. */
export function bucketLockedBy(
  bucketId: string,
  assessments: { title: string; published?: boolean; mode?: string; setBuckets?: { bucketId: string }[] }[],
): string | null {
  const hit = assessments.find(
    (a) => a.published && a.mode === "buckets" && (a.setBuckets ?? []).some((r) => r.bucketId === bucketId),
  );
  return hit ? hit.title : null;
}
