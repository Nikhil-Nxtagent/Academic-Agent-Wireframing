import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SectionCard } from "@/components/admin/common";
import { useStore, type BulkImportOutcome, type BulkStudentRow } from "@/data/mockStore";
import { splitBatches, type ValidationResult } from "@/lib/studentImport";
import { StatChip } from "./ImportWizard";

const CHUNK = 500;

export function CommitStep({
  validation, duplicateMode, fileName, onBack,
}: {
  validation: ValidationResult;
  duplicateMode: "skip" | "update";
  fileName: string;
  onBack: () => void;
}) {
  const { bulkImportStudents } = useStore();
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<BulkImportOutcome | null>(null);

  const deptDecision = new Map(validation.departments.map((e) => [e.key, e.decision]));
  const batchDecision = new Map(validation.batches.map((e) => [e.key, e.decision]));

  const payload: BulkStudentRow[] = validation.rows
    .filter((r) => r.action !== "blocked")
    .map((r) => {
      const dKey = normKey(r.values.department);
      const names = splitBatches(r.values.batch);
      const d = deptDecision.get(dKey);
      const mapped = names
        .map((n) => batchDecision.get(normKey(n)))
        .map((b) => (b?.type === "map" ? b.id : undefined))
        .filter((x): x is string => !!x);
      return {
        rollNo: r.values.rollNo || undefined,
        name: r.values.name,
        email: r.values.email,
        departmentId: r.departmentId ?? (d?.type === "map" ? d.id : undefined),
        departmentName: r.values.department || undefined,
        programId: r.programId,
        programName: r.values.program || undefined,
        batchIds: [...new Set([...(r.batchIds ?? []), ...mapped])],
        batchNames: names,
        subjectCodes: r.values.subjects.split(/[;|,]/).map((s) => s.trim()).filter(Boolean),
      };
    });

  async function commit() {
    setRunning(true);
    setProgress(0);
    const totals: BulkImportOutcome = {
      created: 0, updated: 0, skipped: 0, departmentsCreated: 0, batchesCreated: 0,
    };
    for (let i = 0; i < payload.length; i += CHUNK) {
      const chunk = payload.slice(i, i + CHUNK);
      const last = i + CHUNK >= payload.length;
      const out = await bulkImportStudents(chunk, {
        createMissing: true,
        updateExisting: duplicateMode === "update",
        auditLabel: last
          ? `Imported ${payload.length.toLocaleString()} student rows from ${fileName || "an uploaded file"}`
          : undefined,
      });
      totals.created += out.created;
      totals.updated += out.updated;
      totals.skipped += out.skipped;
      totals.departmentsCreated += out.departmentsCreated;
      totals.batchesCreated += out.batchesCreated;
      setProgress(Math.min(100, Math.round(((i + chunk.length) / payload.length) * 100)));
      await new Promise((r) => setTimeout(r, 0));
    }
    setResult(totals);
    setRunning(false);
  }

  if (result) {
    return (
      <SectionCard title="Import complete">
        <div className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" /> Your roster is on the platform.
          </p>
          <div className="grid gap-3 sm:grid-cols-5">
            <StatChip label="Students created" value={result.created} tone="ok" />
            <StatChip label="Students updated" value={result.updated} tone="muted" />
            <StatChip label="Rows skipped" value={result.skipped} tone="warn" />
            <StatChip label="Departments created" value={result.departmentsCreated} tone="muted" />
            <StatChip label="Batches created" value={result.batchesCreated} tone="muted" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild><Link to="/ops/students">View students</Link></Button>
            <Button asChild variant="outline"><Link to="/ops/batches">View batches</Link></Button>
            <Button asChild variant="ghost"><Link to="/ops/structure">See the structure map</Link></Button>
          </div>
        </div>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Ready to commit">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <StatChip label="Students to create" value={validation.counts.create} tone="ok" />
          <StatChip label="Students to update" value={duplicateMode === "update" ? validation.counts.update : 0} tone="muted" />
          <StatChip label="Departments to create" value={validation.departments.filter((e) => e.decision.type === "create").length} tone="muted" />
          <StatChip label="Batches to create" value={validation.batches.filter((e) => e.decision.type === "create").length} tone="muted" />
        </div>
        <p className="text-sm text-muted-foreground">
          Rows are written in chunks of {CHUNK} so the page stays responsive on a 10,000-student roster.
        </p>
        {running && <Progress value={progress} className="h-2" />}
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onBack} disabled={running}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <Button onClick={commit} disabled={running || payload.length === 0}>
            <Rocket className="mr-2 h-4 w-4" />
            {running ? `Importing… ${progress}%` : `Import ${payload.length.toLocaleString()} students`}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

function normKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}
