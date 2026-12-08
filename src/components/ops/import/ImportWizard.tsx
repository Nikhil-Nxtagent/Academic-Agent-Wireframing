import { useMemo, useState } from "react";
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Sparkles, Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SectionCard } from "@/components/admin/common";
import { normalizeKey } from "@/lib/entityMatch";
import { useStore } from "@/data/mockStore";
import {
  STUDENT_CSV_TEMPLATE, STUDENT_FIELDS, autoMapColumns, buildRows, downloadTextFile,
  parseStudentFile, validateRows,
  type ColumnMapping, type ImportRow, type ParsedFile, type PendingEntity,
  type RowValues, type StudentField,
} from "@/lib/studentImport";
import { ReviewStep } from "./ReviewStep";
import { CommitStep } from "./CommitStep";

const STEPS = ["Upload", "Map columns", "Review & fix", "Commit"] as const;

export function ImportWizard() {
  const { data } = useStore();
  const [step, setStep] = useState(0);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedFile>({ headers: [], rows: [] });
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [parseError, setParseError] = useState("");
  const [busy, setBusy] = useState(false);

  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("update");
  const [entityDecisions, setEntityDecisions] = useState<Record<string, PendingEntity["decision"]>>({});
  const [acceptedDuplicates, setAcceptedDuplicates] = useState<Set<number>>(new Set());
  const [resolvedClashes, setResolvedClashes] = useState<Set<number>>(new Set());

  const ctx = useMemo(
    () => ({
      students: data.students.map((s) => ({ id: s.id, name: s.name, email: s.email, rollNo: s.rollNo })),
      departments: data.departments.map((d) => ({ id: d.id, name: d.name })),
      batches: data.batches.map((b) => ({ id: b.id, name: b.name })),
      programs: data.programs.flatMap((p) => [
        { id: p.id, name: p.name },
        { id: p.id, name: p.code },
      ]),
      subjectCodes: data.subjects.map((s) => s.code),
      campusNames: data.campuses.flatMap((c) => [c.name, c.code]),
      schoolOfDepartment: Object.fromEntries(
        data.departments.map((d) => [
          normalizeKey(d.name),
          data.schools.find((s) => s.id === d.schoolId)?.name ?? "",
        ]),
      ),
    }),
    [data.students, data.departments, data.batches, data.programs, data.subjects, data.campuses, data.schools],
  );

  const validation = useMemo(
    () => validateRows(rows, ctx, { duplicateMode, entityDecisions, acceptedDuplicates, resolvedClashes }),
    [rows, ctx, duplicateMode, entityDecisions, acceptedDuplicates, resolvedClashes],
  );

  async function onFile(file: File) {
    setBusy(true);
    setParseError("");
    try {
      const p = await parseStudentFile(file);
      if (!p.headers.length) throw new Error("No header row found in this file.");
      const m = autoMapColumns(p.headers);
      setFileName(file.name);
      setParsed(p);
      setMapping(m);
      setRows(buildRows(p, m));
      setStep(1);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Could not read this file.");
    } finally {
      setBusy(false);
    }
  }

  const mappedFields = new Set(Object.values(mapping).filter(Boolean) as StudentField[]);
  const missingRequired = STUDENT_FIELDS.filter((f) => f.required && !mappedFields.has(f.key));

  function editRow(index: number, field: StudentField, value: string) {
    setRows((prev) => prev.map((r) => (r.index === index ? { ...r, values: { ...r.values, [field]: value } } : r)));
  }
  function editRows(edits: { index: number; values: Partial<RowValues> }[]) {
    const byIndex = new Map(edits.map((e) => [e.index, e.values]));
    setRows((prev) =>
      prev.map((r) => (byIndex.has(r.index) ? { ...r, values: { ...r.values, ...byIndex.get(r.index) } } : r)),
    );
  }

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap items-center gap-2">
        {STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <button
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                i === step
                  ? "border-transparent bg-primary text-primary-foreground"
                  : i < step
                    ? "bg-accent-purple-soft/50 text-foreground"
                    : "text-muted-foreground"
              }`}
            >
              <span className="text-xs font-semibold tabular-nums">{i + 1}</span>
              {label}
            </button>
            {i < STEPS.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <SectionCard title="Upload your roster">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              CSV, TSV or Excel. Files are parsed in your browser — a 10,000-row roster is fine.
            </p>
            <label
              className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-10 text-center transition-colors hover:bg-accent-purple-soft/30"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) void onFile(f);
              }}
            >
              <Upload className="h-8 w-8 text-accent-purple" />
              <div className="text-sm font-medium">Drop your file here, or click to browse</div>
              <div className="text-xs text-muted-foreground">.csv, .tsv, .xlsx, .xls</div>
              <input
                type="file"
                accept=".csv,.tsv,.txt,.xlsx,.xls"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                }}
              />
            </label>
            {busy && <p className="text-sm text-muted-foreground">Reading file…</p>}
            {parseError && (
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" /> {parseError}
              </p>
            )}
            <Button
              variant="outline"
              onClick={() => downloadTextFile("student-import-template.csv", STUDENT_CSV_TEMPLATE)}
            >
              <Download className="mr-2 h-4 w-4" /> Download CSV template
            </Button>
          </div>
        </SectionCard>
      )}

      {step === 1 && (
        <SectionCard
          title="Match your columns"
          action={
            <Badge variant="secondary" className="gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {fileName} · {parsed.rows.length.toLocaleString()} rows
            </Badge>
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              We matched these automatically. Change anything that looks wrong — the first data row is shown as a preview.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {parsed.headers.map((h, i) => (
                <div key={`${h}-${i}`} className="rounded-xl border p-3">
                  <Label className="text-xs text-muted-foreground">Column “{h || `#${i + 1}`}”</Label>
                  <Select
                    value={mapping[i] || "none"}
                    onValueChange={(v) => {
                      const next: ColumnMapping = { ...mapping, [i]: v === "none" ? "" : (v as StudentField) };
                      setMapping(next);
                      setRows(buildRows(parsed, next));
                    }}
                  >
                    <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Ignore this column</SelectItem>
                      {STUDENT_FIELDS.map((f) => (
                        <SelectItem key={f.key} value={f.key}>
                          {f.label}{f.required ? " *" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-2 truncate text-xs text-muted-foreground">
                    e.g. {parsed.rows[0]?.[i] || "—"}
                  </p>
                </div>
              ))}
            </div>
            {missingRequired.length > 0 && (
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Still needed: {missingRequired.map((f) => f.label).join(", ")}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setStep(0)}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
              <Button disabled={missingRequired.length > 0} onClick={() => setStep(2)}>
                Validate {rows.length.toLocaleString()} rows <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </SectionCard>
      )}

      {step === 2 && (
        <ReviewStep
          validation={validation}
          duplicateMode={duplicateMode}
          setDuplicateMode={setDuplicateMode}
          departmentCandidates={ctx.departments}
          batchCandidates={ctx.batches}
          onEntityDecision={(key, decision) => setEntityDecisions((p) => ({ ...p, [key]: decision }))}
          onEditRow={editRow}
          onApplySuggestions={editRows}
          onAcceptDuplicate={(i) => setAcceptedDuplicates((p) => new Set(p).add(i))}
          onResolveClash={(i) => setResolvedClashes((p) => new Set(p).add(i))}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <CommitStep
          validation={validation}
          duplicateMode={duplicateMode}
          fileName={fileName}
          onBack={() => setStep(2)}
        />
      )}
    </div>
  );
}

/** Small helper reused by the review step. */
export function StatChip({
  label, value, tone,
}: { label: string; value: number; tone: "ok" | "warn" | "bad" | "muted" }) {
  const tones = {
    ok: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    warn: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    bad: "bg-destructive/10 text-destructive",
    muted: "bg-muted text-muted-foreground",
  } as const;
  return (
    <div className={`rounded-xl px-4 py-3 ${tones[tone]}`}>
      <div className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</div>
      <div className="text-xs font-medium">{label}</div>
    </div>
  );
}

export { Input, CheckCircle2, Sparkles };
