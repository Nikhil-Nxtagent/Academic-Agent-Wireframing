/**
 * Helpers that turn a Try-it widget's live on-screen state into a compact
 * plain-text snapshot the AI Tutor can reason over. Everything the tutor
 * answers with must come from here — never invented rows.
 */

const MAX_ROWS = 15;
const MAX_CHARS = 2000;

/** Render a small text table from headers + rows. */
export function textTable(
  columns: string[],
  rows: (string | number)[][],
): string {
  if (columns.length === 0) return "(no columns)";
  const shown = rows.slice(0, MAX_ROWS);
  const lines = [
    columns.join(" | "),
    columns.map(() => "---").join(" | "),
    ...shown.map((r) => r.map((c) => String(c)).join(" | ")),
  ];
  if (rows.length > shown.length)
    lines.push(`… ${rows.length - shown.length} more row(s) not listed`);
  if (rows.length === 0) lines.push("(no rows — empty result)");
  return lines.join("\n");
}

/** Join labelled sections and clamp the total size. */
export function snapshotText(parts: (string | false | null | undefined)[]) {
  const text = parts.filter(Boolean).join("\n\n").trim();
  return text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}\n…(truncated)` : text;
}
