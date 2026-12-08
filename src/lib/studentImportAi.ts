/**
 * AI data review — DEMO MODE.
 *
 * The model is deliberately not wired up yet. This module exposes the exact
 * signature the real implementation will keep, so the backend engineer can
 * swap `reviewRows` for a server-side call (server function + API key, key
 * never in the browser, only flagged cell values sent) without touching the
 * wizard UI or the data flow.
 */
import { normalizeKey, titleCaseName } from "./entityMatch";
import type { RowState, StudentField } from "./studentImport";

export interface AiSuggestion {
  rowIndex: number;
  field: StudentField;
  from: string;
  to: string;
  reason: string;
  confidence: "high" | "medium" | "low";
}

export interface AiReviewResult {
  suggestions: AiSuggestion[];
  /** True while the local stub is answering instead of a real model. */
  demoMode: boolean;
}

export const AI_REVIEW_DEMO_MODE = true;

const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gnail.com": "gmail.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "outlok.com": "outlook.com",
};

/**
 * Reviews the flagged rows and returns proposed edits.
 * Suggestions are advisory — the caller decides what to apply.
 */
export async function reviewRows(
  rows: RowState[],
  ctx: { departmentNames: string[]; batchNames: string[] },
): Promise<AiReviewResult> {
  // Simulated round-trip so the demo shows real progress feedback.
  await new Promise((r) => setTimeout(r, 650));

  const suggestions: AiSuggestion[] = [];
  const add = (s: AiSuggestion) => { if (s.from !== s.to) suggestions.push(s); };

  for (const row of rows) {
    const v = row.values;

    // Swapped name / email columns
    if (v.name.includes("@") && !v.email.includes("@")) {
      add({ rowIndex: row.index, field: "name", from: v.name, to: titleCaseName(v.email), reason: "Name and email columns look swapped.", confidence: "high" });
      add({ rowIndex: row.index, field: "email", from: v.email, to: v.name.trim().toLowerCase(), reason: "Name and email columns look swapped.", confidence: "high" });
      continue;
    }

    // Name casing / spacing
    if (v.name.trim()) {
      const fixed = titleCaseName(v.name);
      if (fixed !== v.name) {
        add({ rowIndex: row.index, field: "name", from: v.name, to: fixed, reason: "Normalised capitalisation and spacing.", confidence: "high" });
      }
    }

    // Email domain typos + whitespace/casing
    if (v.email.trim()) {
      const cleaned = v.email.trim().toLowerCase().replace(/\s+/g, "");
      const [local, domain] = cleaned.split("@");
      const fixedDomain = domain ? DOMAIN_TYPOS[domain] : undefined;
      const next = fixedDomain ? `${local}@${fixedDomain}` : cleaned;
      if (next !== v.email) {
        add({
          rowIndex: row.index,
          field: "email",
          from: v.email,
          to: next,
          reason: fixedDomain ? `"${domain}" looks like a typo for "${fixedDomain}".` : "Removed stray spaces and normalised casing.",
          confidence: fixedDomain ? "medium" : "high",
        });
      }
    }

    // Roll number prefixes / noise
    if (v.rollNo.trim()) {
      const fixed = v.rollNo.replace(/^(roll|reg|id)\s*(no\.?|number)?\s*[:\-#]?\s*/i, "").trim();
      if (fixed !== v.rollNo) {
        add({ rowIndex: row.index, field: "rollNo", from: v.rollNo, to: fixed, reason: "Removed label text from the roll number.", confidence: "high" });
      }
    }

    // Department / batch spelling aligned to what already exists
    const alignTo = (value: string, names: string[]) =>
      names.find((n) => normalizeKey(n) === normalizeKey(value) && n !== value.trim());
    const dept = alignTo(v.department, ctx.departmentNames);
    if (dept) {
      add({ rowIndex: row.index, field: "department", from: v.department, to: dept, reason: "Matches an existing department with different spacing/casing.", confidence: "high" });
    }
    const batch = alignTo(v.batch, ctx.batchNames);
    if (batch) {
      add({ rowIndex: row.index, field: "batch", from: v.batch, to: batch, reason: "Matches an existing batch with different spacing/casing.", confidence: "high" });
    }
  }

  return { suggestions, demoMode: AI_REVIEW_DEMO_MODE };
}
