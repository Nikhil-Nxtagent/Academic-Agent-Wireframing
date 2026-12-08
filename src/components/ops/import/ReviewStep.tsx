import { useMemo, useState } from "react";
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, Sparkles, Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SectionCard } from "@/components/admin/common";
import type { MatchCandidate } from "@/lib/entityMatch";
import {
  downloadTextFile, errorRowsCsv,
  type PendingEntity, type RowState, type RowValues, type StudentField, type ValidationResult,
} from "@/lib/studentImport";
import { reviewRows, type AiSuggestion } from "@/lib/studentImportAi";
import { StatChip } from "./ImportWizard";

type Filter = "all" | "errors" | "warnings" | "ready";

interface Props {
  validation: ValidationResult;
  duplicateMode: "skip" | "update";
  setDuplicateMode: (m: "skip" | "update") => void;
  departmentCandidates: MatchCandidate[];
  batchCandidates: MatchCandidate[];
  onEntityDecision: (key: string, decision: PendingEntity["decision"]) => void;
  onEditRow: (index: number, field: StudentField, value: string) => void;
  onApplySuggestions: (edits: { index: number; values: Partial<RowValues> }[]) => void;
  onAcceptDuplicate: (index: number) => void;
  onResolveClash: (index: number) => void;
  onBack: () => void;
  onNext: () => void;
}

export function ReviewStep(props: Props) {
  const { validation, duplicateMode, setDuplicateMode } = props;
  const [filter, setFilter] = useState<Filter>("errors");
  const [aiRunning, setAiRunning] = useState(false);
  const [aiRan, setAiRan] = useState(false);
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([]);

  const shown = useMemo(() => {
    const rows = validation.rows;
    const list =
      filter === "errors"
        ? rows.filter((r) => r.issues.some((i) => i.level === "error"))
        : filter === "warnings"
          ? rows.filter((r) => r.issues.some((i) => i.level === "warning"))
          : filter === "ready"
            ? rows.filter((r) => r.issues.length === 0)
            : rows;
    return list;
  }, [validation.rows, filter]);

  async function runAi() {
    setAiRunning(true);
    const flagged = validation.rows.filter((r) => r.issues.length > 0).slice(0, 500);
    const res = await reviewRows(flagged.length ? flagged : validation.rows.slice(0, 200), {
      departmentNames: props.departmentCandidates.map((d) => d.name),
      batchNames: props.batchCandidates.map((b) => b.name),
    });
    setSuggestions(res.suggestions);
    setAiRunning(false);
    setAiRan(true);
  }

  function applySuggestions(list: AiSuggestion[]) {
    const byRow = new Map<number, Partial<RowValues>>();
    list.forEach((s) => byRow.set(s.rowIndex, { ...byRow.get(s.rowIndex), [s.field]: s.to }));
    props.onApplySuggestions([...byRow.entries()].map(([index, values]) => ({ index, values })));
    setSuggestions((p) => p.filter((s) => !list.includes(s)));
  }

  const canProceed = validation.counts.create + validation.counts.update > 0;

  return (
    <div className="space-y-6">
      <SectionCard title="What we found">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <StatChip label="New students" value={validation.counts.create} tone="ok" />
            <StatChip label="Existing — will update" value={validation.counts.update} tone="muted" />
            <StatChip label="Rows with warnings" value={validation.counts.warnings} tone="warn" />
            <StatChip label="Blocked rows" value={validation.counts.blocked} tone="bad" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">When a student already exists:</span>
            <Select value={duplicateMode} onValueChange={(v) => setDuplicateMode(v as "skip" | "update")}>
              <SelectTrigger className="w-[260px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="update">Update their details</SelectItem>
                <SelectItem value="skip">Skip the row</SelectItem>
              </SelectContent>
            </Select>
            {validation.counts.blocked > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadTextFile("import-errors.csv", errorRowsCsv(validation.rows))}
              >
                <Download className="mr-2 h-4 w-4" /> Download blocked rows
              </Button>
            )}
          </div>
        </div>
      </SectionCard>

      {(validation.departments.length > 0 || validation.batches.length > 0) && (
        <SectionCard title="New departments & batches">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              These names aren’t in the platform yet. Map anything that’s really an existing record so you don’t end
              up with “CSE-A” and “cse a” side by side.
            </p>
            {[
              ...validation.departments.map((e) => ({ e, kind: "Department", candidates: props.departmentCandidates })),
              ...validation.batches.map((e) => ({ e, kind: "Batch", candidates: props.batchCandidates })),
            ].map(({ e, kind, candidates }) => (
              <div key={`${kind}-${e.key}`} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
                <Badge variant="outline">{kind}</Badge>
                <span className="font-medium">{e.label}</span>
                <span className="text-xs text-muted-foreground">{e.rowCount.toLocaleString()} rows</span>
                {e.suggestion && (
                  <span className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Did you mean “{e.suggestion.name}”? ({Math.round(e.suggestion.score * 100)}% match)
                  </span>
                )}
                <Select
                  value={e.decision.type === "map" ? e.decision.id : "create"}
                  onValueChange={(v) =>
                    props.onEntityDecision(e.key, v === "create" ? { type: "create" } : { type: "map", id: v })
                  }
                >
                  <SelectTrigger className="ml-auto w-[280px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="create">Create “{e.label}”</SelectItem>
                    {candidates.map((c) => (
                      <SelectItem key={c.id} value={c.id}>Use existing · {c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="AI data review"
        action={<Badge variant="secondary" className="gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Demo mode</Badge>}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Runs a language model over the flagged rows and proposes corrections — casing, typo’d email domains,
            swapped columns, stray labels. Nothing is changed until you accept it. In this build the suggestions come
            from a local stub; the backend team can point it at a real model without any UI change.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={runAi} disabled={aiRunning}>
              <Wand2 className="mr-2 h-4 w-4" />
              {aiRunning ? "Reviewing…" : aiRan ? "Run review again" : "Review my data with AI"}
            </Button>
            {suggestions.length > 0 && (
              <>
                <Button
                  variant="outline"
                  onClick={() => applySuggestions(suggestions.filter((s) => s.confidence === "high"))}
                >
                  Accept all high-confidence
                </Button>
                <Button variant="ghost" onClick={() => setSuggestions([])}>Dismiss all</Button>
              </>
            )}
          </div>

          {aiRan && suggestions.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> No corrections proposed.
            </p>
          )}

          {suggestions.length > 0 && (
            <div className="max-h-[320px] overflow-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Field</th>
                    <th className="px-3 py-2">Current</th>
                    <th className="px-3 py-2">Proposed</th>
                    <th className="px-3 py-2">Why</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {suggestions.map((s, i) => (
                    <tr key={`${s.rowIndex}-${s.field}-${i}`} className="border-t">
                      <td className="px-3 py-2 tabular-nums">{s.rowIndex}</td>
                      <td className="px-3 py-2">{s.field}</td>
                      <td className="px-3 py-2 text-muted-foreground line-through">{s.from || "—"}</td>
                      <td className="px-3 py-2 font-medium text-emerald-600 dark:text-emerald-400">{s.to}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {s.reason} <Badge variant="outline" className="ml-1">{s.confidence}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="ghost" onClick={() => applySuggestions([s])}>Accept</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard
        title={`Rows (${shown.length.toLocaleString()})`}
        action={
          <div className="flex flex-wrap gap-1.5">
            {(["errors", "warnings", "ready", "all"] as Filter[]).map((f) => (
              <Button key={f} size="sm" variant={filter === f ? "secondary" : "ghost"} onClick={() => setFilter(f)}>
                {f[0].toUpperCase() + f.slice(1)}
              </Button>
            ))}
          </div>
        }
      >
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing here — good news.</p>
        ) : (
          <ul className="divide-y">
            {shown.slice(0, 100).map((row) => (
              <RowCard
                key={row.index}
                row={row}
                onEdit={props.onEditRow}
                onAcceptDuplicate={props.onAcceptDuplicate}
                onResolveClash={props.onResolveClash}
              />
            ))}
          </ul>
        )}
        {shown.length > 100 && (
          <p className="pt-3 text-xs text-muted-foreground">
            Showing the first 100 of {shown.length.toLocaleString()} rows.
          </p>
        )}
      </SectionCard>

      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={props.onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button disabled={!canProceed} onClick={props.onNext}>
          Continue to commit <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
        {validation.counts.blocked > 0 && (
          <span className="text-xs text-muted-foreground">
            {validation.counts.blocked.toLocaleString()} blocked rows will be left out.
          </span>
        )}
      </div>
    </div>
  );
}

function RowCard({
  row, onEdit, onAcceptDuplicate, onResolveClash,
}: {
  row: RowState;
  onEdit: (index: number, field: StudentField, value: string) => void;
  onAcceptDuplicate: (index: number) => void;
  onResolveClash: (index: number) => void;
}) {
  const hasError = row.issues.some((i) => i.level === "error");
  const editable: StudentField[] = ["rollNo", "name", "email", "department", "batch"];

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="tabular-nums">Row {row.index}</Badge>
        <Badge variant={hasError ? "destructive" : row.action === "update" ? "secondary" : "outline"}>
          {hasError ? "Blocked" : row.action === "update" ? "Update" : "New"}
        </Badge>
        <span className="text-sm font-medium">{row.values.name || "—"}</span>
        <span className="text-xs text-muted-foreground">{row.values.email || "no email"}</span>
      </div>

      {row.issues.length > 0 && (
        <ul className="mt-2 space-y-1">
          {row.issues.map((issue, i) => (
            <li
              key={i}
              className={`flex flex-wrap items-center gap-2 text-xs ${
                issue.level === "error" ? "text-destructive" : "text-amber-600 dark:text-amber-400"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {issue.message}
              {issue.code === "possible_duplicate" && (
                <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => onAcceptDuplicate(row.index)}>
                  These are different people
                </Button>
              )}
              {issue.code === "email_clash" && (
                <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => onResolveClash(row.index)}>
                  Keep as-is
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {hasError && (
        <div className="mt-2 grid gap-2 sm:grid-cols-5">
          {editable.map((f) => (
            <Input
              key={f}
              value={row.values[f]}
              placeholder={f}
              aria-label={`${f} for row ${row.index}`}
              onChange={(e) => onEdit(row.index, f, e.target.value)}
            />
          ))}
        </div>
      )}
    </li>
  );
}
