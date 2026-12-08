import type * as XLSXType from "xlsx";

export type ExportSubjectRow = {
  subjectCode: string;
  subjectName: string;
  assessmentsTaken: number;
  assessmentsTotal: number;
  avgScore: number | null;
  grade: string | null;
  lastAt: string | null;
  practiceHours: number;
  effort: number | null;
  scoreDelta: number | null;
};

export type ExportStudentRow = {
  name: string;
  email: string;
  sectionName: string;
  subjectCount: number;
  assessmentsTaken: number;
  assessmentsTotal: number;
  avgScore: number | null;
  grade: string | null;
  lastAt: string | null;
  practiceHours: number;
  effort: number | null;
  scoreDelta: number | null;
  subjects: ExportSubjectRow[];
};

export type ExportSummary = {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  avg: number;
};

export type ExportFilters = {
  semesterCode: string;
  subject: string;
  section: string;
  assessment: string;
  status: string;
  search: string;
  grades: string[];
  sort: string;
};

const GRADE_FILL: Record<string, string> = {
  A: "BBF7D0",
  B: "D9F99D",
  C: "FEF08A",
  D: "FED7AA",
  E: "FECACA",
};

const HEADER_FILL = "E9D5FF";
const TITLE_FILL = "8B5CF6";

function autoWidths(rows: (string | number | null)[][]): { wch: number }[] {
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      const len = cell == null ? 0 : String(cell).length;
      widths[i] = Math.max(widths[i] ?? 8, Math.min(len + 2, 48));
    });
  }
  return widths.map((wch) => ({ wch }));
}

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toISOString().slice(0, 10) : "";
const pct = (n: number, d: number) => (d > 0 ? n / d : 0);

export async function exportStudentsXlsx(
  rows: ExportStudentRow[],
  summary: ExportSummary,
  filters: ExportFilters,
) {
  const XLSX = (await import("xlsx")) as typeof XLSXType;
  const wb = XLSX.utils.book_new();

  const header = [
    "Name", "Email", "Section", "Subject Code", "Subject Name",
    "Assessments Taken", "Assessments Total", "Completion",
    "Last Active", "Avg Score", "Grade",
    "Practice Hours", "Effort", "Score Δ",
  ];

  const body: (string | number)[][] = [];

  for (const r of rows) {
    if (r.subjects.length === 0) {
      body.push([r.name, r.email, r.sectionName, "", "", 0, 0, 0, "", "", "", 0, "", ""]);
      continue;
    }
    for (const s of r.subjects) {
      body.push([
        r.name,
        r.email,
        r.sectionName,
        s.subjectCode,
        s.subjectName,
        s.assessmentsTaken,
        s.assessmentsTotal,
        pct(s.assessmentsTaken, s.assessmentsTotal),
        fmtDate(s.lastAt),
        s.avgScore != null ? s.avgScore / 100 : "",
        s.grade ?? "",
        s.practiceHours,
        s.effort != null ? s.effort : "",
        s.scoreDelta != null ? s.scoreDelta : "",
      ]);
    }
  }

  const aoa: (string | number)[][] = [header, ...body];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  for (let c = 0; c < header.length; c++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c });
    const cell = ws[addr];
    if (!cell) continue;
    cell.s = {
      font: { bold: true, color: { rgb: "1F2937" } },
      fill: { patternType: "solid", fgColor: { rgb: HEADER_FILL } },
      alignment: { horizontal: "left", vertical: "center" },
      border: { bottom: { style: "thin", color: { rgb: "9CA3AF" } } },
    };
  }

  for (let i = 0; i < body.length; i++) {
    const rowIdx = i + 1;

    const compAddr = XLSX.utils.encode_cell({ r: rowIdx, c: 7 });
    if (ws[compAddr]) {
      ws[compAddr].t = "n";
      ws[compAddr].z = "0%";
      ws[compAddr].s = { ...(ws[compAddr].s || {}), numFmt: "0%" };
    }

    const avgAddr = XLSX.utils.encode_cell({ r: rowIdx, c: 9 });
    if (ws[avgAddr] && typeof ws[avgAddr].v === "number") {
      ws[avgAddr].t = "n";
      ws[avgAddr].z = "0%";
      ws[avgAddr].s = {
        ...(ws[avgAddr].s || {}),
        numFmt: "0%",
        font: { bold: true, color: { rgb: "111827" } },
      };
    }

    const gradeAddr = XLSX.utils.encode_cell({ r: rowIdx, c: 10 });
    const gradeVal = ws[gradeAddr]?.v as string | undefined;
    if (gradeVal && GRADE_FILL[gradeVal]) {
      ws[gradeAddr].s = {
        font: { bold: true, color: { rgb: "1F2937" } },
        fill: { patternType: "solid", fgColor: { rgb: GRADE_FILL[gradeVal] } },
        alignment: { horizontal: "center" },
      };
    }
  }

  ws["!cols"] = autoWidths(aoa);
  ws["!freeze"] = { xSplit: 0, ySplit: 1 };
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: body.length, c: header.length - 1 },
    }),
  };
  XLSX.utils.book_append_sheet(wb, ws, "Students");

  const sumAoa: (string | number)[][] = [
    ["Student Details Export", ""],
    ["Semester", filters.semesterCode],
    ["Generated", new Date().toLocaleString()],
    ["", ""],
    ["Totals", ""],
    ["Total students", summary.total],
    ["Completed", summary.completed],
    ["In progress", summary.inProgress],
    ["Not started", summary.notStarted],
    ["Average score (%)", summary.avg],
    ["", ""],
    ["Active filters", ""],
    ["Subject", filters.subject],
    ["Section", filters.section],
    ["Assessment", filters.assessment],
    ["Status", filters.status],
    ["Search", filters.search || "—"],
    ["Grades", filters.grades.length ? filters.grades.join(", ") : "—"],
    ["Sort", filters.sort],
  ];
  const sws = XLSX.utils.aoa_to_sheet(sumAoa);
  sws["!cols"] = [{ wch: 24 }, { wch: 32 }];
  sws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];

  const titleCell = sws["A1"];
  if (titleCell) {
    titleCell.s = {
      font: { bold: true, sz: 14, color: { rgb: "FFFFFF" } },
      fill: { patternType: "solid", fgColor: { rgb: TITLE_FILL } },
      alignment: { horizontal: "center", vertical: "center" },
    };
  }
  for (const r of [4, 11]) {
    const addr = XLSX.utils.encode_cell({ r, c: 0 });
    if (sws[addr]) {
      sws[addr].s = {
        font: { bold: true, color: { rgb: "1F2937" } },
        fill: { patternType: "solid", fgColor: { rgb: HEADER_FILL } },
      };
    }
  }
  for (const r of [1, 2, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18]) {
    const addr = XLSX.utils.encode_cell({ r, c: 0 });
    if (sws[addr]) {
      sws[addr].s = { ...(sws[addr].s || {}), font: { bold: true } };
    }
  }
  XLSX.utils.book_append_sheet(wb, sws, "Summary");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array", cellStyles: true });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `student-details_${filters.semesterCode}_${date}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
