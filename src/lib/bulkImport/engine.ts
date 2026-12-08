/**
 * Generic bulk-import engine.
 *
 * The student wizard has its own tuned pipeline (`@/lib/studentImport`).
 * This engine covers every *structural* entity — departments, programs,
 * batches, subjects, faculty and assignments — with one spec-driven
 * parse → map → validate flow, reusing the same normalisation and
 * near-duplicate matching so "CSE-A", "cse a" and "CSE‑A " never become
 * three different batches.
 */
import { exactMatch, nearMatch, normalizeEmail, normalizeKey, type MatchCandidate, type NearMatch } from "@/lib/entityMatch";
import type { StoreData } from "@/data/mockStore";

export type EntityKind =
  | "campuses"
  | "terms"
  | "schools"
  | "departments"
  | "programs"
  | "batches"
  | "subjects"
  | "faculty"
  | "assignments";

export const ENTITY_ORDER: EntityKind[] = [
  "campuses",
  "terms",
  "schools",
  "departments",
  "programs",
  "batches",
  "subjects",
  "faculty",
  "assignments",
];

/** Which context list a reference column resolves against. */
export type RefList = "campuses" | "schools" | "departments" | "programs" | "subjects" | "batches" | "faculty" | "semesters";

export interface FieldSpec {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
  /** Resolve this column against an existing list. */
  ref?: RefList;
  /** When the reference is missing, create it (warning) instead of blocking. */
  refCreatable?: boolean;
  /** Column accepts several values separated by ; or |. */
  multi?: boolean;
  /** Numeric columns are coerced and validated. */
  numeric?: boolean;
  /** Restrict values to this set (case-insensitive). */
  oneOf?: string[];
}

export interface EntitySpec {
  kind: EntityKind;
  label: string;
  /** Sheet name expected in a multi-sheet workbook. */
  sheet: string;
  description: string;
  fields: FieldSpec[];
  /** Field keys that together identify one record. */
  identity: string[];
  /** Example rows for the downloadable template (values in field order). */
  example: string[][];
  /** Current records serialised in field order, ids resolved to readable names. */
  toRows?: (data: StoreData) => string[][];
}

// ---------- parsing ----------

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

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

export function parseCsv(name: string, text: string): ParsedSheet {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return { name, headers: [], rows: [] };
  return { name, headers: splitCsvLine(lines[0]), rows: lines.slice(1).map(splitCsvLine) };
}

/** Parses CSV/TSV as a single sheet, or every sheet of an Excel workbook. */
export async function parseWorkbook(file: File): Promise<ParsedSheet[]> {
  if (!/\.(xlsx|xls)$/i.test(file.name)) {
    const base = file.name.replace(/\.[^.]+$/, "");
    return [parseCsv(base, await file.text())];
  }
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return wb.SheetNames.map((sheetName) => {
    const matrix = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[sheetName], {
      header: 1, blankrows: false, raw: false, defval: "",
    });
    if (!matrix.length) return { name: sheetName, headers: [], rows: [] };
    const headers = (matrix[0] ?? []).map((h) => String(h ?? "").trim());
    const rows = matrix.slice(1).map((r) => headers.map((_, i) => String(r?.[i] ?? "").trim()));
    return { name: sheetName, headers, rows };
  }).filter((s) => s.headers.length > 0);
}

// ---------- mapping ----------

export type Mapping = Record<number, string>;

export function autoMap(spec: EntitySpec, headers: string[]): Mapping {
  const map: Mapping = {};
  const used = new Set<string>();
  headers.forEach((h, i) => {
    const key = normalizeKey(h);
    const field = spec.fields.find(
      (f) =>
        !used.has(f.key) &&
        // Field keys are matched too, so a downloaded template re-imports as-is.
        (normalizeKey(f.key) === key ||
          normalizeKey(f.label) === key ||
          f.aliases.some((a) => normalizeKey(a) === key)),
    );
    map[i] = field ? ((used.add(field.key), field.key)) : "";
  });
  return map;
}

/** How well a sheet's headers fit a spec, 0..1. Used to auto-detect sheets. */
export function sheetFit(spec: EntitySpec, headers: string[]): number {
  const map = autoMap(spec, headers);
  const mapped = new Set(Object.values(map).filter(Boolean));
  const required = spec.fields.filter((f) => f.required);
  if (required.some((f) => !mapped.has(f.key))) return 0;
  // Divide by whichever is larger so a two-field spec can't "win" a rich
  // sheet just by matching two of its columns.
  return mapped.size / Math.max(1, spec.fields.length, headers.filter(Boolean).length);
}

export interface ImportRow {
  index: number;
  values: Record<string, string>;
}

export function buildRows(sheet: ParsedSheet, mapping: Mapping): ImportRow[] {
  return sheet.rows
    .map((cells, i) => {
      const values: Record<string, string> = {};
      Object.entries(mapping).forEach(([col, field]) => {
        if (!field) return;
        values[field] = (cells[Number(col)] ?? "").trim();
      });
      return { index: i + 1, values };
    })
    .filter((r) => Object.values(r.values).some((v) => v.length > 0));
}

// ---------- validation ----------

export interface Issue {
  level: "error" | "warning";
  code: string;
  field?: string;
  message: string;
}

export interface RowState extends ImportRow {
  issues: Issue[];
  action: "create" | "update" | "blocked";
  existingId?: string;
  suggestion?: NearMatch | null;
}

export interface RefLists {
  campuses: MatchCandidate[];
  schools: MatchCandidate[];
  departments: MatchCandidate[];
  programs: MatchCandidate[];
  subjects: MatchCandidate[];
  batches: MatchCandidate[];
  faculty: (MatchCandidate & { email?: string })[];
  /** Academic terms, so a batch can be tied to the semester it runs in. */
  semesters: MatchCandidate[];
}

/**
 * Who the upload is for. Lets us reject rows that carry another partner's or
 * campus's identification columns, and flag an institute that contradicts the
 * department on the same row.
 */
export interface ImportScope {
  partnerName: string;
  partnerCode: string;
  campuses: { name: string; code: string }[];
  /** Institute name for a department name, used to catch mismatched rows. */
  schoolOfDepartment: Record<string, string>;
}

export interface ValidationResult {
  rows: RowState[];
  counts: { create: number; update: number; blocked: number; warnings: number };
  /** Names this sheet will bring into existence, per list. */
  willCreate: Record<string, string[]>;
}

/** Checks the Partner / Campus / Institute identification columns on a row. */
function identityIssues(v: Record<string, string>, scope: ImportScope): Issue[] {
  const out: Issue[] = [];
  const eq = (a: string, b: string) => normalizeKey(a) === normalizeKey(b);
  const pName = (v.partnerName ?? "").trim();
  const pCode = (v.partnerCode ?? "").trim();
  if (pName && !eq(pName, scope.partnerName)) {
    out.push({
      level: "error", code: "partner_mismatch", field: "partnerName",
      message: `This row is for "${pName}" but you are importing into ${scope.partnerName}.`,
    });
  }
  if (pCode && scope.partnerCode && !eq(pCode, scope.partnerCode)) {
    out.push({
      level: "error", code: "partner_mismatch", field: "partnerCode",
      message: `Partner code "${pCode}" does not match ${scope.partnerCode}.`,
    });
  }

  const cName = (v.campusName ?? "").trim();
  const cCode = (v.campusCode ?? "").trim();
  const byName = cName ? scope.campuses.find((c) => eq(c.name, cName)) : undefined;
  const byCode = cCode ? scope.campuses.find((c) => eq(c.code, cCode)) : undefined;
  if (cName && !byName) {
    out.push({
      level: "error", code: "campus_missing", field: "campusName",
      message: `Campus "${cName}" does not exist under ${scope.partnerName}. Add it on the Campuses sheet first.`,
    });
  }
  if (cCode && !byCode) {
    out.push({
      level: "error", code: "campus_missing", field: "campusCode",
      message: `Campus code "${cCode}" does not exist under ${scope.partnerName}.`,
    });
  }
  if (byName && byCode && byName.code !== byCode.code) {
    out.push({
      level: "error", code: "campus_mismatch", field: "campusCode",
      message: `Campus "${byName.name}" has code ${byName.code}, not ${cCode}.`,
    });
  }

  const dept = (v.department ?? "").trim();
  const school = (v.school ?? "").trim();
  const realSchool = dept ? scope.schoolOfDepartment[normalizeKey(dept)] : undefined;
  if (dept && school && realSchool && !eq(realSchool, school)) {
    out.push({
      level: "warning", code: "school_mismatch", field: "school",
      message: `${dept} belongs to "${realSchool}", not "${school}". The department wins.`,
    });
  }
  return out;
}

const isYes = (s?: string) => ["yes", "true", "y", "active", "1"].includes(normalizeKey(s ?? ""));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function identityKey(spec: EntitySpec, values: Record<string, string>): string {
  return spec.identity.map((k) => normalizeKey(values[k] ?? "")).join("|");
}

/**
 * @param pending names created by *other* sheets in the same upload, so a
 * batch can reference a department that only exists in the Departments sheet.
 */
export function validateSheet(
  spec: EntitySpec,
  rows: ImportRow[],
  lists: RefLists,
  pending: Partial<Record<RefList, string[]>> = {},
  scope?: ImportScope,
): ValidationResult {
  const seen = new Map<string, number>();
  /** Terms sheet: first row that marked each campus's active term. */
  const activeByCampus = new Map<string, number>();
  const willCreate: Record<string, string[]> = {};

  const noteCreate = (list: RefList, name: string) => {
    const bucket = (willCreate[list] ??= []);
    if (!bucket.some((n) => normalizeKey(n) === normalizeKey(name))) bucket.push(name.trim());
  };

  const existingCandidates: MatchCandidate[] =
    spec.kind === "schools"
      ? lists.schools
    : spec.kind === "faculty"
      ? lists.faculty
      : spec.kind === "departments"
        ? lists.departments
        : spec.kind === "programs"
          ? lists.programs
          : spec.kind === "batches"
            ? lists.batches
            : spec.kind === "subjects"
              ? lists.subjects
              : [];

  const out: RowState[] = rows.map((row) => {
    const issues: Issue[] = [];
    const v = row.values;

    for (const f of spec.fields) {
      const raw = (v[f.key] ?? "").trim();
      if (f.required && !raw) {
        issues.push({ level: "error", code: "required", field: f.key, message: `${f.label} is missing.` });
        continue;
      }
      if (!raw) continue;
      if (f.key === "email" && !EMAIL_RE.test(raw)) {
        issues.push({ level: "error", code: "email_invalid", field: f.key, message: `"${raw}" is not a valid email.` });
      }
      if (f.numeric && Number.isNaN(Number(raw))) {
        issues.push({ level: "error", code: "not_number", field: f.key, message: `${f.label} must be a number.` });
      }
      if (f.oneOf && !f.oneOf.some((o) => normalizeKey(o) === normalizeKey(raw))) {
        issues.push({
          level: "error", code: "bad_value", field: f.key,
          message: `${f.label} must be one of: ${f.oneOf.join(", ")}.`,
        });
      }
      if (f.ref) {
        const candidates = lists[f.ref] as MatchCandidate[];
        // Faculty columns accept several emails separated by ; , or |; other
        // multi-value refs (e.g. a staff member's institutes) split on ; or |.
        const parts = f.key === "facultyEmail"
          ? raw.split(/[;,|]/).map((s) => s.trim()).filter(Boolean)
          : f.multi
            ? raw.split(/[;|]/).map((s) => s.trim()).filter(Boolean)
            : [raw];
        for (const part of parts) {
          const hit = exactMatch(part, candidates);
          const pendingHit = (pending[f.ref] ?? []).some((n) => normalizeKey(n) === normalizeKey(part));
          if (!hit && !pendingHit) {
            const near = nearMatch(part, candidates);
            if (near) {
              issues.push({
                level: "warning", code: "ref_near", field: f.key,
                message: `${f.label} "${part}" looks like the existing "${near.name}" (${Math.round(near.score * 100)}% match).`,
              });
            }
            if (f.refCreatable) {
              noteCreate(f.ref, part);
              issues.push({ level: "warning", code: "ref_new", field: f.key, message: `${f.label} "${part}" will be created.` });
            } else {
              issues.push({ level: "error", code: "ref_missing", field: f.key, message: `${f.label} "${part}" does not exist yet.` });
            }
          }
        }
      }
    }

    if (scope) issues.push(...identityIssues(v, scope));

    if (spec.kind === "terms") {
      const badDate = (s?: string) => Boolean(s?.trim()) && !/^\d{4}-\d{2}-\d{2}$/.test(s!.trim());
      if (badDate(v.startDate)) {
        issues.push({ level: "error", code: "bad_date", field: "startDate", message: "Start date must look like 2026-07-01." });
      }
      if (badDate(v.endDate)) {
        issues.push({ level: "error", code: "bad_date", field: "endDate", message: "End date must look like 2026-12-15." });
      }
      if (v.startDate && v.endDate && v.startDate.trim() > v.endDate.trim()) {
        issues.push({ level: "error", code: "date_order", field: "endDate", message: "The end date comes before the start date." });
      }
      // Only one term can be the active one on a campus.
      if (isYes(v.active)) {
        const campusKey = normalizeKey(v.campusName ?? "");
        const first = activeByCampus.get(campusKey);
        if (first !== undefined) {
          issues.push({
            level: "error", code: "two_active", field: "active",
            message: `Row ${first} already marks an active term for this campus. Only one term can be active.`,
          });
        } else {
          activeByCampus.set(campusKey, row.index);
        }
      }
    }

    // identity: in-file duplicates and existing records
    const key = identityKey(spec, v);
    let existingId: string | undefined;
    let suggestion: NearMatch | null = null;
    if (key.replace(/\|/g, "")) {
      const first = seen.get(key);
      if (first !== undefined) {
        issues.push({ level: "error", code: "dup_in_file", message: `Same ${spec.label.toLowerCase()} as row ${first} in this file.` });
      } else {
        seen.set(key, row.index);
      }

      if (spec.kind === "faculty") {
        const email = normalizeEmail(v.email ?? "");
        existingId = lists.faculty.find((f) => normalizeEmail(f.email ?? "") === email)?.id;
      } else if (spec.kind === "subjects") {
        existingId = lists.subjects.find((s) => normalizeKey(s.name) === normalizeKey(v.code ?? ""))?.id;
      } else if (existingCandidates.length) {
        existingId = exactMatch(spec.identity.map((k) => v[k] ?? "").join(" "), existingCandidates)?.id;
      }

      if (!existingId && existingCandidates.length && spec.kind !== "assignments") {
        const label = spec.kind === "subjects" ? (v.name ?? "") : spec.identity.map((k) => v[k] ?? "").join(" ");
        suggestion = nearMatch(label, existingCandidates);
        if (suggestion) {
          issues.push({
            level: "warning", code: "near_existing",
            message: `Looks like the existing "${suggestion.name}" (${Math.round(suggestion.score * 100)}% match). Check the spelling before committing.`,
          });
        }
      }
    }

    const blocked = issues.some((i) => i.level === "error");
    return {
      ...row,
      issues,
      action: blocked ? "blocked" : existingId ? "update" : "create",
      existingId,
      suggestion,
    };
  });

  return {
    rows: out,
    counts: {
      create: out.filter((r) => r.action === "create").length,
      update: out.filter((r) => r.action === "update").length,
      blocked: out.filter((r) => r.action === "blocked").length,
      warnings: out.filter((r) => r.issues.some((i) => i.level === "warning")).length,
    },
    willCreate,
  };
}

/** Names a clean sheet contributes to a ref list (for cross-sheet resolution). */
export function producedNames(spec: EntitySpec, rows: RowState[]): { list: RefList; names: string[] } | null {
  const list: Partial<Record<EntityKind, RefList>> = {
    campuses: "campuses",
    schools: "schools",
    departments: "departments",
    programs: "programs",
    batches: "batches",
    subjects: "subjects",
    faculty: "faculty",
  };
  const target = list[spec.kind];
  if (!target) return null;
  const nameField = spec.kind === "subjects" ? "code" : spec.kind === "faculty" ? "email" : "name";
  return {
    list: target,
    names: rows.filter((r) => r.action !== "blocked").map((r) => r.values[nameField] ?? "").filter(Boolean),
  };
}

export function csvEscape(s: string): string {
  return `"${String(s ?? "").replace(/"/g, '""')}"`;
}

export function errorCsv(spec: EntitySpec, rows: RowState[]): string {
  const header = ["row", ...spec.fields.map((f) => f.key), "problem"].join(",");
  const body = rows
    .filter((r) => r.issues.some((i) => i.level === "error"))
    .map((r) =>
      [
        r.index,
        ...spec.fields.map((f) => csvEscape(r.values[f.key] ?? "")),
        csvEscape(r.issues.filter((i) => i.level === "error").map((i) => i.message).join(" ")),
      ].join(","),
    );
  return [header, ...body].join("\n");
}

export function specCsvTemplate(spec: EntitySpec): string {
  return [spec.fields.map((f) => f.key).join(","), ...spec.example.map((r) => r.map(csvEscape).join(","))].join("\n");
}

export function downloadFile(name: string, content: string | Blob, mime = "text/csv;charset=utf-8") {
  const blob = typeof content === "string" ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
