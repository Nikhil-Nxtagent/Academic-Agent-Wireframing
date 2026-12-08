/**
 * Student bulk import: file parsing, column mapping, and deterministic
 * validation. No React, no store access — the wizard passes in a context
 * snapshot so this stays pure and testable.
 */
import {
  emailLocalKey,
  exactMatch,
  nearMatch,
  normalizeEmail,
  normalizeKey,
  type MatchCandidate,
  type NearMatch,
} from "./entityMatch";

export type StudentField =
  | "rollNo"
  | "name"
  | "email"
  | "campus"
  | "school"
  | "department"
  | "batch"
  | "program"
  | "subjects";

export const STUDENT_FIELDS: {
  key: StudentField;
  label: string;
  required: boolean;
  aliases: string[];
}[] = [
  { key: "rollNo", label: "Roll number", required: false, aliases: ["roll", "roll no", "rollno", "roll number", "registration", "reg no", "student id", "id"] },
  { key: "name", label: "Full name", required: true, aliases: ["name", "full name", "student name", "student"] },
  { key: "email", label: "Email", required: true, aliases: ["email", "e mail", "email id", "mail", "email address"] },
  { key: "campus", label: "Campus", required: false, aliases: ["campus", "campus name", "campus code"] },
  { key: "school", label: "Institute / school", required: false, aliases: ["school", "institute", "college"] },
  { key: "department", label: "Department", required: false, aliases: ["department", "dept", "branch"] },
  { key: "batch", label: "Batches (separate several with ;)", required: false, aliases: ["batch", "batches", "class", "batch name", "group"] },
  { key: "program", label: "Program", required: false, aliases: ["program", "programme", "course", "degree"] },
  { key: "subjects", label: "Subjects", required: false, aliases: ["subjects", "subject codes", "papers", "electives"] },
];

export const STUDENT_CSV_TEMPLATE = [
  "roll_no,name,email,campus,school,department,batch,program,subjects",
  "CSE2025001,Ravi Kumar,ravi.kumar@university.edu,Main Campus,School of Engineering,Computer Science,CSE-A — 2025 intake,B.Tech CSE,CS201;CS202",
  "CSE2025002,Ananya Sharma,ananya.sharma@university.edu,Main Campus,School of Engineering,Computer Science,CSE-A — 2025 intake; Data Science elective,B.Tech CSE,CS201",
].join("\n");

export function downloadTextFile(name: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- parsing ----------

function splitCsvLine(line: string): string[] {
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
    else if (ch === "," || ch === "\t") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export interface ParsedFile {
  headers: string[];
  rows: string[][];
}

export function parseCsvText(text: string): ParsedFile {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return { headers: [], rows: [] };
  const headers = splitCsvLine(lines[0]);
  const rows = lines.slice(1).map(splitCsvLine);
  return { headers, rows };
}

/** Parses CSV/TSV directly, and XLSX/XLS through a lazily-loaded `xlsx`. */
export async function parseStudentFile(file: File): Promise<ParsedFile> {
  const isSheet = /\.(xlsx|xls)$/i.test(file.name);
  if (!isSheet) return parseCsvText(await file.text());

  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, blankrows: false, raw: false, defval: "" });
  if (!matrix.length) return { headers: [], rows: [] };
  const headers = (matrix[0] ?? []).map((h) => String(h ?? "").trim());
  const rows = matrix.slice(1).map((r) => headers.map((_, i) => String(r?.[i] ?? "").trim()));
  return { headers, rows };
}

// ---------- mapping ----------

export type ColumnMapping = Record<number, StudentField | "">;

export function autoMapColumns(headers: string[]): ColumnMapping {
  const map: ColumnMapping = {};
  const used = new Set<StudentField>();
  headers.forEach((h, i) => {
    const key = normalizeKey(h);
    const field = STUDENT_FIELDS.find(
      (f) => !used.has(f.key) && (normalizeKey(f.label) === key || f.aliases.some((a) => normalizeKey(a) === key)),
    );
    if (field) {
      map[i] = field.key;
      used.add(field.key);
    } else {
      map[i] = "";
    }
  });
  return map;
}

export type RowValues = Record<StudentField, string>;

export interface ImportRow {
  /** 1-based data row number as it appears in the uploaded file. */
  index: number;
  values: RowValues;
  original: RowValues;
}

const EMPTY_VALUES: RowValues = {
  rollNo: "", name: "", email: "", campus: "", school: "", department: "", batch: "", program: "", subjects: "",
};

export function buildRows(parsed: ParsedFile, mapping: ColumnMapping): ImportRow[] {
  return parsed.rows
    .map((cells, i) => {
      const values: RowValues = { ...EMPTY_VALUES };
      Object.entries(mapping).forEach(([colIdx, field]) => {
        if (!field) return;
        values[field] = (cells[Number(colIdx)] ?? "").trim();
      });
      return { index: i + 1, values, original: { ...values } };
    })
    .filter((r) => Object.values(r.values).some((v) => v.length > 0));
}

// ---------- validation ----------

export type IssueLevel = "error" | "warning";

export interface RowIssue {
  level: IssueLevel;
  code: string;
  field?: StudentField;
  message: string;
}

export type RowAction = "create" | "update" | "blocked";

export interface RowState extends ImportRow {
  issues: RowIssue[];
  action: RowAction;
  /** id of the platform student this row resolves to, when updating. */
  existingStudentId?: string;
  departmentId?: string;
  /** A row may name several batches, separated by ; or |. */
  batchIds?: string[];
  programId?: string;
}

export interface PendingEntity {
  key: string;
  label: string;
  rowCount: number;
  suggestion: NearMatch | null;
  /** "create" a new record, or map every row onto an existing id. */
  decision: { type: "create" } | { type: "map"; id: string };
}

export interface ValidationContext {
  students: { id: string; name: string; email: string; rollNo?: string }[];
  departments: MatchCandidate[];
  batches: MatchCandidate[];
  programs?: MatchCandidate[];
  subjectCodes: string[];
  /** Campus names and codes that exist under the partner being imported into. */
  campusNames?: string[];
  /** Institute name for a department name, to catch contradicting rows. */
  schoolOfDepartment?: Record<string, string>;
}

export interface ValidationResult {
  rows: RowState[];
  departments: PendingEntity[];
  batches: PendingEntity[];
  counts: { create: number; update: number; blocked: number; warnings: number };
}

/** Batch cells may list several batches, separated by ; or |. */
export function splitBatches(raw: string): string[] {
  return raw.split(/[;|]/).map((s) => s.trim()).filter(Boolean);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRows(
  rows: ImportRow[],
  ctx: ValidationContext,
  opts: {
    duplicateMode: "skip" | "update";
    /** normalised entity key -> decision carried over from a previous pass */
    entityDecisions?: Record<string, PendingEntity["decision"]>;
    /** row indexes the admin has explicitly acknowledged as "different people" */
    acceptedDuplicates?: Set<number>;
    /** row indexes the admin resolved for an in-file email clash */
    resolvedClashes?: Set<number>;
  },
): ValidationResult {
  const decisions = opts.entityDecisions ?? {};
  const byEmail = new Map<string, ImportRow[]>();
  const byRoll = new Map<string, ImportRow[]>();
  const byNameBatch = new Map<string, ImportRow[]>();
  const byLooseEmail = new Map<string, ImportRow[]>();

  for (const r of rows) {
    const push = (m: Map<string, ImportRow[]>, k: string) => {
      if (!k) return;
      const list = m.get(k) ?? [];
      list.push(r);
      m.set(k, list);
    };
    push(byEmail, normalizeEmail(r.values.email));
    push(byRoll, normalizeKey(r.values.rollNo));
    push(byNameBatch, `${normalizeKey(r.values.name)}|${normalizeKey(r.values.batch)}`);
    push(byLooseEmail, emailLocalKey(r.values.email));
  }

  const existingByEmail = new Map(ctx.students.map((s) => [normalizeEmail(s.email), s]));
  const existingByRoll = new Map(
    ctx.students.filter((s) => s.rollNo).map((s) => [normalizeKey(s.rollNo!), s]),
  );
  const subjectCodeSet = new Set(ctx.subjectCodes.map((c) => normalizeKey(c)));

  const pendingDepartments = new Map<string, PendingEntity>();
  const pendingBatches = new Map<string, PendingEntity>();

  const resolveEntity = (
    raw: string,
    candidates: MatchCandidate[],
    bucket: Map<string, PendingEntity>,
  ): { id?: string; pendingKey?: string } => {
    const key = normalizeKey(raw);
    if (!key) return {};
    const hit = exactMatch(raw, candidates);
    if (hit) return { id: hit.id };
    const existing = bucket.get(key);
    if (existing) {
      existing.rowCount += 1;
      return existing.decision.type === "map"
        ? { id: existing.decision.id, pendingKey: key }
        : { pendingKey: key };
    }
    const suggestion = nearMatch(raw, candidates);
    // Never auto-map on a near match: a close name may genuinely be a new
    // batch (CSE-C 2026 vs CSE-A 2025). We surface the suggestion instead.
    const decision = decisions[key] ?? { type: "create" as const };
    const entity: PendingEntity = { key, label: raw.trim(), rowCount: 1, suggestion, decision };
    bucket.set(key, entity);
    return decision.type === "map" ? { id: decision.id, pendingKey: key } : { pendingKey: key };
  };

  const out: RowState[] = rows.map((row) => {
    const issues: RowIssue[] = [];
    const v = row.values;

    if (!v.name.trim()) issues.push({ level: "error", code: "name_missing", field: "name", message: "Name is missing." });
    if (!v.email.trim()) {
      issues.push({ level: "error", code: "email_missing", field: "email", message: "Email is missing." });
    } else if (!EMAIL_RE.test(v.email.trim())) {
      issues.push({ level: "error", code: "email_invalid", field: "email", message: `"${v.email}" is not a valid email address.` });
    }
    if (v.name.includes("@") && !v.email.includes("@")) {
      issues.push({ level: "error", code: "columns_swapped", message: "Name and email look swapped." });
    }

    // in-file duplicates
    const emailKey = normalizeEmail(v.email);
    const sameEmail = byEmail.get(emailKey) ?? [];
    if (emailKey && sameEmail.length > 1) {
      const differentPerson = sameEmail.some(
        (o) => normalizeKey(o.values.name) !== normalizeKey(v.name) || normalizeKey(o.values.rollNo) !== normalizeKey(v.rollNo),
      );
      if (differentPerson && !opts.resolvedClashes?.has(row.index)) {
        issues.push({
          level: "error",
          code: "email_clash",
          field: "email",
          message: `Same email used by a different student on row ${sameEmail.filter((o) => o.index !== row.index)[0]?.index}.`,
        });
      } else if (!differentPerson) {
        issues.push({ level: "warning", code: "row_repeated", message: "This exact row appears more than once in the file — only one will be imported." });
      }
    }

    const rollKey = normalizeKey(v.rollNo);
    if (rollKey && (byRoll.get(rollKey) ?? []).length > 1) {
      issues.push({ level: "error", code: "roll_duplicate", field: "rollNo", message: "This roll number appears on more than one row." });
    }

    const looseKey = emailLocalKey(v.email);
    if (emailKey && (byLooseEmail.get(looseKey) ?? []).length > 1 && (byEmail.get(emailKey) ?? []).length === 1) {
      issues.push({ level: "warning", code: "email_near_duplicate", field: "email", message: "Nearly identical to another email in this file." });
    }

    const nameKey = `${normalizeKey(v.name)}|${normalizeKey(v.batch)}`;
    if (
      normalizeKey(v.name) &&
      (byNameBatch.get(nameKey) ?? []).length > 1 &&
      !rollKey &&
      !opts.acceptedDuplicates?.has(row.index)
    ) {
      issues.push({ level: "warning", code: "possible_duplicate", message: "Same name and batch as another row, with no roll number to tell them apart." });
    }

    // existing platform records
    const existing =
      (rollKey ? existingByRoll.get(rollKey) : undefined) ?? existingByEmail.get(emailKey);
    if (existing && rollKey && existingByEmail.get(emailKey) && existingByEmail.get(emailKey)!.id !== existing.id) {
      issues.push({ level: "error", code: "email_taken", field: "email", message: `This email already belongs to ${existingByEmail.get(emailKey)!.name}.` });
    }

    // entity resolution
    const dept = resolveEntity(v.department, ctx.departments, pendingDepartments);
    const batchNames = splitBatches(v.batch);
    const batchResults = batchNames.map((n) => ({ name: n, ...resolveEntity(n, ctx.batches, pendingBatches) }));
    // Campus / institute identification columns
    if (v.campus && ctx.campusNames?.length) {
      const known = ctx.campusNames.some((n) => normalizeKey(n) === normalizeKey(v.campus));
      if (!known) {
        issues.push({ level: "error", code: "campus_missing", field: "campus", message: `Campus "${v.campus}" does not exist under this partner.` });
      }
    }
    if (v.department && v.school && ctx.schoolOfDepartment) {
      const real = ctx.schoolOfDepartment[normalizeKey(v.department)];
      if (real && normalizeKey(real) !== normalizeKey(v.school)) {
        issues.push({ level: "warning", code: "school_mismatch", field: "school", message: `${v.department} belongs to "${real}", not "${v.school}". The department wins.` });
      }
    }
    if (v.department && dept.pendingKey && !dept.id) {
      issues.push({ level: "warning", code: "department_new", field: "department", message: `Department "${v.department}" will be created.` });
    }
    for (const b of batchResults) {
      if (b.pendingKey && !b.id) {
        issues.push({ level: "warning", code: "batch_new", field: "batch", message: `Batch "${b.name}" will be created.` });
      }
    }
    if (batchNames.length > 1) {
      issues.push({ level: "warning", code: "batch_multiple", field: "batch", message: `This student will be added to ${batchNames.length} batches.` });
    }
    if (!v.batch.trim()) {
      issues.push({ level: "warning", code: "batch_missing", field: "batch", message: "No batch — the student will be imported without a batch." });
    }

    if (v.subjects.trim()) {
      const unknown = v.subjects
        .split(/[;|,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((c) => !subjectCodeSet.has(normalizeKey(c)));
      if (unknown.length) {
        issues.push({ level: "warning", code: "subject_unknown", field: "subjects", message: `Unknown subject code(s): ${unknown.join(", ")} — ignored.` });
      }
    }

    const blocked = issues.some((i) => i.level === "error");
    const action: RowAction = blocked
      ? "blocked"
      : existing
        ? opts.duplicateMode === "update"
          ? "update"
          : "blocked"
        : "create";

    if (existing && opts.duplicateMode === "skip" && !blocked) {
      issues.push({ level: "warning", code: "existing_skipped", message: `${existing.name} already exists — skipped.` });
    }

    return {
      ...row,
      issues,
      action,
      existingStudentId: existing?.id,
      departmentId: dept.id,
      batchIds: batchResults.map((b) => b.id).filter((x): x is string => !!x),
      programId: row.values.program ? exactMatch(row.values.program, ctx.programs ?? [])?.id : undefined,
    };
  });

  const counts = {
    create: out.filter((r) => r.action === "create").length,
    update: out.filter((r) => r.action === "update").length,
    blocked: out.filter((r) => r.action === "blocked").length,
    warnings: out.filter((r) => r.issues.some((i) => i.level === "warning")).length,
  };

  return {
    rows: out,
    departments: [...pendingDepartments.values()],
    batches: [...pendingBatches.values()],
    counts,
  };
}

/** CSV of only the rows that could not be imported, for a fix-and-reupload loop. */
export function errorRowsCsv(rows: RowState[]): string {
  const header = "row,roll_no,name,email,campus,school,department,batch,program,subjects,problem";
  const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  const body = rows
    .filter((r) => r.issues.some((i) => i.level === "error"))
    .map((r) =>
      [
        r.index,
        esc(r.values.rollNo),
        esc(r.values.name),
        esc(r.values.email),
        esc(r.values.campus),
        esc(r.values.school),
        esc(r.values.department),
        esc(r.values.batch),
        esc(r.values.program),
        esc(r.values.subjects),
        esc(r.issues.filter((i) => i.level === "error").map((i) => i.message).join(" ")),
      ].join(","),
    );
  return [header, ...body].join("\n");
}
