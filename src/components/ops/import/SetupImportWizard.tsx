import { useMemo, useRef, useState } from "react";
import {
  ArrowRight, CheckCircle2, Download, FileSpreadsheet, Loader2, RotateCcw, Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { normalizeKey } from "@/lib/entityMatch";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useStore, type BulkSetupOutcome, type BulkSetupPayload } from "@/data/mockStore";
import {
  ENTITY_ORDER, autoMap, buildRows, downloadFile, errorCsv, parseWorkbook, producedNames,
  sheetFit, validateSheet,
  type EntityKind, type ImportRow, type Mapping, type ParsedSheet, type RefLists, type RowState,
  type ValidationResult,
} from "@/lib/bulkImport/engine";
import { SPECS, SPEC_LIST } from "@/lib/bulkImport/specs";
import { RowTable, SheetSummary, Stat } from "./shared";
import { TemplateDownloadButton } from "./TemplateDownloadButton";

type Step = "upload" | "map" | "review" | "commit";

interface SheetBinding {
  kind: EntityKind;
  sheet: ParsedSheet;
  mapping: Mapping;
  enabled: boolean;
}

const STEPS: { id: Step; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "map", label: "Map columns" },
  { id: "review", label: "Review" },
  { id: "commit", label: "Commit" },
];

/**
 * The shared import wizard. With `only` set it becomes a single-module
 * importer (one sheet, one entity); without it, the full structure import.
 */
export function SetupImportWizard({ only }: { only?: EntityKind } = {}) {
  const { data, bulkImportSetup } = useStore();
  const specList = only ? [SPECS[only]] : SPEC_LIST;
  const [step, setStep] = useState<Step>("upload");
  const [fileName, setFileName] = useState("");
  const [bindings, setBindings] = useState<SheetBinding[]>([]);
  const [activeKind, setActiveKind] = useState<EntityKind>(only ?? "departments");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outcome, setOutcome] = useState<BulkSetupOutcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const lists: RefLists = useMemo(
    () => ({
      campuses: data.campuses.flatMap((c) => [
        { id: c.id, name: c.name },
        { id: c.id, name: c.code },
      ]),
      schools: data.schools.map((s) => ({ id: s.id, name: s.name })),
      departments: data.departments.map((d) => ({ id: d.id, name: d.name })),
      programs: data.programs.flatMap((p) => [
        { id: p.id, name: p.name },
        { id: p.id, name: p.code },
      ]),
      subjects: data.subjects.map((s) => ({ id: s.id, name: s.code })),
      batches: data.batches.map((b) => ({ id: b.id, name: b.name })),
      faculty: data.users.map((u) => ({ id: u.id, name: u.email, email: u.email })),
      semesters: data.semesters.flatMap((s) => [
        { id: s.id, name: s.label },
        { id: s.id, name: s.code },
      ]),
    }),
    [data],
  );

  /** The partner and campuses this upload must belong to. */
  const scope = useMemo(
    () => ({
      partnerName: data.institutions[0]?.name ?? "",
      partnerCode: data.institutions[0]?.code ?? "",
      campuses: data.campuses.map((c) => ({ name: c.name, code: c.code })),
      schoolOfDepartment: Object.fromEntries(
        data.departments.map((d) => [
          normalizeKey(d.name),
          data.schools.find((s) => s.id === d.schoolId)?.name ?? "",
        ]),
      ),
    }),
    [data],
  );

  /** Validation runs in dependency order so a batch can reference a department
   * that only exists in the Departments sheet of the same workbook. */
  const results = useMemo(() => {
    const out = new Map<EntityKind, { rows: ImportRow[]; result: ValidationResult }>();
    const pending: Partial<Record<string, string[]>> = {};
    for (const kind of ENTITY_ORDER) {
      const binding = bindings.find((b) => b.kind === kind && b.enabled);
      if (!binding) continue;
      const spec = SPECS[kind];
      const rows = buildRows(binding.sheet, binding.mapping);
      const result = validateSheet(spec, rows, lists, pending, scope);
      out.set(kind, { rows, result });
      const produced = producedNames(spec, result.rows);
      if (produced) pending[produced.list] = [...(pending[produced.list] ?? []), ...produced.names];
      Object.entries(result.willCreate).forEach(([list, names]) => {
        pending[list] = [...(pending[list] ?? []), ...names];
      });
    }
    return out;
  }, [bindings, lists, scope]);

  const totals = useMemo(() => {
    let create = 0, update = 0, blocked = 0, warnings = 0;
    results.forEach(({ result }) => {
      create += result.counts.create;
      update += result.counts.update;
      blocked += result.counts.blocked;
      warnings += result.counts.warnings;
    });
    return { create, update, blocked, warnings };
  }, [results]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const sheets: ParsedSheet[] = [];
      for (const f of Array.from(files)) sheets.push(...(await parseWorkbook(f)));
      const next: SheetBinding[] = [];
      const taken = new Set<EntityKind>();
      // Pass 1: exact sheet-name matches win outright.
      for (const sheet of sheets) {
        const byName = specList.find((s) => s.sheet.toLowerCase() === sheet.name.toLowerCase().trim());
        if (!byName || taken.has(byName.kind)) continue;
        taken.add(byName.kind);
        next.push({ kind: byName.kind, sheet, mapping: autoMap(byName, sheet.headers), enabled: true });
      }
      // Pass 2: remaining sheets take the best-fitting spec still available.
      for (const sheet of sheets) {
        if (next.some((b) => b.sheet === sheet)) continue;
        const best = specList.filter((s) => !taken.has(s.kind))
          .map((s) => ({ s, fit: sheetFit(s, sheet.headers) }))
          .sort((a, b) => b.fit - a.fit)[0];
        if (!best || best.fit <= 0) continue;
        taken.add(best.s.kind);
        next.push({ kind: best.s.kind, sheet, mapping: autoMap(best.s, sheet.headers), enabled: true });
      }

      if (!next.length) {
        toast.error("Could not recognise any sheet. Download a template to see the expected columns.");
        return;
      }
      setFileName(Array.from(files).map((f) => f.name).join(", "));
      setBindings(next.sort((a, b) => ENTITY_ORDER.indexOf(a.kind) - ENTITY_ORDER.indexOf(b.kind)));
      setActiveKind(next[0].kind);
      setStep("map");
    } catch (e) {
      toast.error(`Could not read the file: ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function commit() {
    setBusy(true);
    setProgress(5);
    const payload: BulkSetupPayload = {};
    const clean = (kind: EntityKind): Record<string, string>[] =>
      (results.get(kind)?.result.rows ?? [])
        .filter((r: RowState) => r.action !== "blocked")
        .map((r) => r.values);

    payload.campuses = clean("campuses") as BulkSetupPayload["campuses"];
    payload.terms = clean("terms").map((r) => ({
      label: r.label ?? "",
      code: r.code,
      campus: r.campusName,
      campusCode: r.campusCode,
      startDate: r.startDate,
      endDate: r.endDate,
      active: r.active,
    }));
    payload.schools = clean("schools") as BulkSetupPayload["schools"];
    payload.departments = clean("departments") as BulkSetupPayload["departments"];
    payload.programs = clean("programs") as BulkSetupPayload["programs"];
    payload.batches = clean("batches") as BulkSetupPayload["batches"];
    payload.subjects = clean("subjects") as BulkSetupPayload["subjects"];
    payload.faculty = clean("faculty") as BulkSetupPayload["faculty"];
    payload.assignments = clean("assignments") as BulkSetupPayload["assignments"];

    setStep("commit");
    // Staged progress keeps the UI honest about dependency order.
    for (let i = 1; i <= 4; i++) {
      await new Promise((r) => setTimeout(r, 90));
      setProgress(5 + i * 15);
    }
    const res = await bulkImportSetup(payload, `${fileName || "Bulk setup"} — structural import`);
    setProgress(100);
    setOutcome(res);
    setBusy(false);
    toast.success("Structure imported.");
  }

  function reset() {
    setBindings([]);
    setFileName("");
    setOutcome(null);
    setProgress(0);
    setStep("upload");
  }

  const activeBinding = bindings.find((b) => b.kind === activeKind);
  const activeResult = results.get(activeKind);

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => {
          const idx = STEPS.findIndex((x) => x.id === step);
          const state = i < idx ? "done" : i === idx ? "current" : "todo";
          return (
            <li key={s.id} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
                  state === "current" && "border-accent-purple bg-accent-purple-soft/50 font-semibold text-accent-purple",
                  state === "done" && "border-emerald-500/40 text-emerald-600",
                  state === "todo" && "text-muted-foreground",
                )}
              >
                {state === "done" ? <CheckCircle2 className="h-4 w-4" /> : <span className="text-xs font-mono">{i + 1}</span>}
                {s.label}
              </span>
              {i < STEPS.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />}
            </li>
          );
        })}
      </ol>

      {step === "upload" && (
        <Card>
          <CardContent className="p-6">
            <div
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void onFiles(e.dataTransfer.files); }}
            >
              <FileSpreadsheet className="mb-3 h-10 w-10 text-accent-purple" />
              <p className="text-base font-semibold">
                {only ? `Drop your ${SPECS[only].sheet} file` : "Drop one Excel workbook (or several CSVs)"}
              </p>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                {only ? (
                  <>
                    Download the template first — it already contains your current {SPECS[only].sheet.toLowerCase()}{" "}
                    and gives you a dropdown on every linked column, so names always match. Edit it, then upload it
                    back here: existing records are updated, new rows are created.
                  </>
                ) : (
                  <>
                    Sheets named <b>Institutes, Departments, Programs, Batches, Subjects, Faculty, Assignments</b>{" "}
                    are detected automatically. Anything unrecognised is matched on its column headers. Records are
                    created in dependency order, so a batch can point at a department defined in the same workbook.
                  </>
                )}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button onClick={() => inputRef.current?.click()} disabled={busy}>
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  Choose file
                </Button>
                <TemplateDownloadButton
                  kind={only}
                  label={only ? "Download template" : "Download full workbook"}
                />
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.tsv,.txt,.xlsx,.xls"
                multiple
                className="hidden"
                onChange={(e) => void onFiles(e.target.files)}
              />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {specList.map((s) => (
                <div key={s.kind} className="flex flex-col rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{s.sheet}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {s.fields.filter((f) => f.required).length} required
                    </Badge>
                  </div>
                  <p className="mt-1 flex-1 text-xs text-muted-foreground">{s.description}</p>
                  <TemplateDownloadButton
                    kind={s.kind}
                    size="sm"
                    variant="ghost"
                    className="mt-2 w-full justify-start px-2"
                    label={`${s.sheet} template`}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {(step === "map" || step === "review") && bindings.length > 0 && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="text-sm">
                <span className="font-medium">{fileName}</span>
                <span className="text-muted-foreground"> · {bindings.length} sheet(s) detected</span>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={reset}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Start over
                </Button>
              </div>
            </CardContent>
          </Card>

          <Tabs value={activeKind} onValueChange={(v) => setActiveKind(v as EntityKind)}>
            <TabsList className="flex h-auto flex-wrap justify-start gap-1">
              {bindings.map((b) => {
                const r = results.get(b.kind)?.result;
                return (
                  <TabsTrigger key={b.kind} value={b.kind} className="gap-2">
                    {SPECS[b.kind].sheet}
                    {r && (
                      <Badge
                        variant={r.counts.blocked ? "destructive" : "secondary"}
                        className="text-[10px]"
                      >
                        {r.rows.length}
                      </Badge>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          {activeBinding && activeResult && (
            <Card>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold">{SPECS[activeKind].label} sheet</h3>
                    <p className="text-xs text-muted-foreground">
                      Sheet "{activeBinding.sheet.name}" · {activeResult.rows.length} rows
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-current"
                      checked={activeBinding.enabled}
                      onChange={(e) =>
                        setBindings((prev) =>
                          prev.map((b) => (b.kind === activeKind ? { ...b, enabled: e.target.checked } : b)),
                        )
                      }
                    />
                    Include this sheet
                  </label>
                </div>

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeBinding.sheet.headers.map((h, i) => (
                    <div key={`${h}-${i}`} className="rounded-lg border p-2.5">
                      <div className="truncate text-xs font-medium text-muted-foreground">{h || `Column ${i + 1}`}</div>
                      <Select
                        value={activeBinding.mapping[i] || "ignore"}
                        onValueChange={(v) =>
                          setBindings((prev) =>
                            prev.map((b) =>
                              b.kind === activeKind
                                ? { ...b, mapping: { ...b.mapping, [i]: v === "ignore" ? "" : v } }
                                : b,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="mt-1.5 h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ignore">Ignore column</SelectItem>
                          {SPECS[activeKind].fields.map((f) => (
                            <SelectItem key={f.key} value={f.key}>
                              {f.label}{f.required ? " *" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>

                <SheetSummary result={activeResult.result} />

                <RowTable kind={activeKind} rows={activeResult.result.rows} />

                {activeResult.result.counts.blocked > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadFile(
                        `${SPECS[activeKind].sheet}-errors.csv`,
                        errorCsv(SPECS[activeKind], activeResult.result.rows),
                      )
                    }
                  >
                    <Download className="mr-2 h-4 w-4" /> Download blocked rows
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex flex-wrap gap-4 text-sm">
                <Stat label="Will create" value={totals.create} tone="good" />
                <Stat label="Will update" value={totals.update} />
                <Stat label="Warnings" value={totals.warnings} tone="warn" />
                <Stat label="Blocked" value={totals.blocked} tone={totals.blocked ? "bad" : undefined} />
              </div>
              <div className="flex gap-2">
                {step === "map" ? (
                  <Button onClick={() => setStep("review")}>
                    Review <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <>
                    <Button variant="ghost" onClick={() => setStep("map")}>Back to mapping</Button>
                    <Button onClick={() => void commit()} disabled={busy || totals.create + totals.update === 0}>
                      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Commit {totals.create + totals.update} records
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {step === "commit" && (
        <Card>
          <CardContent className="space-y-4 p-6">
            <h3 className="text-base font-semibold">
              {outcome ? "Import complete" : "Importing in dependency order…"}
            </h3>
            <Progress value={progress} />
            {!outcome && (
              <p className="text-sm text-muted-foreground">
                Departments → Programs → Batches → Subjects → Faculty → Assignments
              </p>
            )}
            {outcome && (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  {Object.entries(outcome.created).map(([k, v]) => (
                    <div key={`c-${k}`} className="rounded-lg border p-3">
                      <div className="text-2xl font-semibold text-emerald-600">{v}</div>
                      <div className="text-xs capitalize text-muted-foreground">{k} created</div>
                    </div>
                  ))}
                  {Object.entries(outcome.updated).map(([k, v]) => (
                    <div key={`u-${k}`} className="rounded-lg border p-3">
                      <div className="text-2xl font-semibold">{v}</div>
                      <div className="text-xs capitalize text-muted-foreground">{k} updated</div>
                    </div>
                  ))}
                  <div className="rounded-lg border p-3">
                    <div className="text-2xl font-semibold">{outcome.links}</div>
                    <div className="text-xs text-muted-foreground">faculty/batch links</div>
                  </div>
                </div>
                <Button variant="outline" onClick={reset}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Import another file
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

