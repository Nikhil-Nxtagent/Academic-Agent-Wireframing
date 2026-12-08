/**
 * Builds the downloadable Excel templates for the bulk-import modules.
 *
 * A template is a real working copy of the current data: one sheet per entity,
 * every link written as the readable name, and a dropdown (Excel data
 * validation) on every column that points at another record — the values come
 * from a hidden "Lists" sheet generated from the live store, so an admin picks
 * an existing department instead of retyping (and misspelling) it.
 */
import type { StoreData } from "@/data/mockStore";
import type { EntitySpec, RefList } from "./engine";

export interface TemplateOptions {
  /** true → include every current record; false → headers plus the example row. */
  withCurrentData: boolean;
}

const LIST_LIMIT = 2000;
/** Rows below the data that still get the dropdown, so new rows are guided too. */
const SPARE_ROWS = 300;

function colLetter(index: number): string {
  let n = index;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function uniq(values: (string | undefined)[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    const s = (v ?? "").trim();
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
  }
  return out.slice(0, LIST_LIMIT);
}

export function refListValues(data: StoreData, list: RefList): string[] {
  switch (list) {
    case "campuses": return uniq(data.campuses.map((c) => c.name));
    case "schools": return uniq(data.schools.map((s) => s.name));
    case "departments": return uniq(data.departments.map((d) => d.name));
    case "programs": return uniq(data.programs.map((p) => p.name));
    case "subjects": return uniq(data.subjects.map((s) => s.code));
    case "batches": return uniq(data.batches.map((b) => b.name));
    case "faculty": return uniq(data.users.map((u) => u.email));
    case "semesters": return uniq(data.semesters.map((s) => s.label));
    default: return [];
  }
}

export async function buildTemplateWorkbook(
  specs: EntitySpec[],
  data: StoreData,
  opts: TemplateOptions,
): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Operations Admin";
  wb.created = new Date();

  // ---- hidden Lists sheet: one column per dropdown source ----
  const lists = wb.addWorksheet("Lists");
  lists.state = "veryHidden";
  const columnFor = new Map<string, string>(); // list key -> A1 range

  const addList = (key: string, title: string, values: string[]) => {
    if (columnFor.has(key) || values.length === 0) return;
    const idx = lists.columnCount + 1;
    const letter = colLetter(idx);
    lists.getCell(`${letter}1`).value = title;
    values.forEach((v, i) => { lists.getCell(`${letter}${i + 2}`).value = v; });
    columnFor.set(key, `Lists!$${letter}$2:$${letter}$${values.length + 1}`);
  };

  for (const spec of specs) {
    for (const f of spec.fields) {
      if (f.ref) addList(`ref:${f.ref}`, f.ref, refListValues(data, f.ref));
      if (f.oneOf) addList(`one:${spec.kind}:${f.key}`, `${spec.sheet} ${f.label}`, f.oneOf);
    }
  }

  // ---- one sheet per entity ----
  for (const spec of specs) {
    const ws = wb.addWorksheet(spec.sheet);
    const header = spec.fields.map((f) => f.label);
    ws.addRow(header);
    const headRow = ws.getRow(1);
    headRow.font = { bold: true, color: { argb: "FF1F2937" } };
    headRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9D5FF" } };
    headRow.alignment = { vertical: "middle" };
    spec.fields.forEach((f, i) => {
      const cell = headRow.getCell(i + 1);
      const hint = f.multi ? " Several values allowed, separated by ;" : "";
      cell.note = `${f.label}${f.required ? " (required)" : ""}.${hint}`;
      ws.getColumn(i + 1).width = Math.min(42, Math.max(14, f.label.length + 6));
    });
    headRow.commit();

    const rows = opts.withCurrentData && spec.toRows ? spec.toRows(data) : spec.example;
    rows.forEach((r) => ws.addRow(spec.fields.map((_, i) => r[i] ?? "")));

    // dropdowns
    const lastRow = Math.max(rows.length + 1, 1) + SPARE_ROWS;
    spec.fields.forEach((f, i) => {
      const key = f.ref ? `ref:${f.ref}` : f.oneOf ? `one:${spec.kind}:${f.key}` : "";
      const range = key ? columnFor.get(key) : undefined;
      if (!range) return;
      const letter = colLetter(i + 1);
      for (let r = 2; r <= lastRow; r++) {
        ws.getCell(`${letter}${r}`).dataValidation = {
          type: "list",
          allowBlank: true,
          // Multi-value columns keep free text so several picks can be joined with ";".
          showErrorMessage: !f.multi,
          errorStyle: "warning",
          error: `Pick a value from the list, or add several separated by ";".`,
          formulae: [range],
        };
      }
    });

    ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: spec.fields.length } };
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export async function downloadTemplateWorkbook(
  specs: EntitySpec[],
  data: StoreData,
  opts: TemplateOptions,
  fileName: string,
) {
  const blob = await buildTemplateWorkbook(specs, data, opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
