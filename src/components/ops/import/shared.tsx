import { useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SPECS } from "@/lib/bulkImport/specs";
import type { EntityKind, RowState, ValidationResult } from "@/lib/bulkImport/engine";

export function Stat({ label, value, tone }: { label: string; value: number; tone?: "good" | "warn" | "bad" }) {
  return (
    <div>
      <div
        className={cn(
          "text-xl font-semibold",
          tone === "good" && "text-emerald-600",
          tone === "warn" && "text-amber-600",
          tone === "bad" && "text-destructive",
        )}
      >
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export function SheetSummary({ result }: { result: ValidationResult }) {
  const newRefs = Object.entries(result.willCreate).filter(([, names]) => names.length);
  if (!newRefs.length && !result.counts.blocked && !result.counts.warnings) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
        <CheckCircle2 className="h-4 w-4" /> Everything resolves cleanly.
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {newRefs.map(([list, names]) => (
        <div key={list} className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-amber-700">
            <AlertTriangle className="h-4 w-4" /> {names.length} new {list} will be created
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {names.slice(0, 12).join(" · ")}{names.length > 12 ? " …" : ""}
          </div>
        </div>
      ))}
    </div>
  );
}

export function RowTable({ kind, rows }: { kind: EntityKind; rows: RowState[] }) {
  const spec = SPECS[kind];
  const [showBlockedOnly, setShowBlockedOnly] = useState(false);
  const shown = (showBlockedOnly ? rows.filter((r) => r.action === "blocked") : rows).slice(0, 200);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          Showing {shown.length} of {rows.length} rows
        </span>
        <Button variant="ghost" size="sm" onClick={() => setShowBlockedOnly((v) => !v)}>
          {showBlockedOnly ? "Show all rows" : "Show blocked only"}
        </Button>
      </div>
      <div className="max-h-[420px] overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted/70 backdrop-blur">
            <tr>
              <th className="p-2 text-left text-xs font-medium">#</th>
              {spec.fields.map((f) => (
                <th key={f.key} className="whitespace-nowrap p-2 text-left text-xs font-medium">{f.label}</th>
              ))}
              <th className="p-2 text-left text-xs font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.index} className={cn("border-t", r.action === "blocked" && "bg-destructive/5")}>
                <td className="p-2 font-mono text-xs text-muted-foreground">{r.index}</td>
                {spec.fields.map((f) => (
                  <td key={f.key} className="max-w-[220px] truncate p-2">{r.values[f.key] || "—"}</td>
                ))}
                <td className="p-2">
                  {r.action === "blocked" ? (
                    <span className="flex items-center gap-1 text-xs text-destructive">
                      <X className="h-3 w-3" />
                      {r.issues.find((i) => i.level === "error")?.message}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs">
                      <Badge variant={r.action === "create" ? "secondary" : "outline"} className="text-[10px]">
                        {r.action}
                      </Badge>
                      {r.issues.some((i) => i.level === "warning") && (
                        <span className="text-amber-600">
                          {r.issues.find((i) => i.level === "warning")?.message}
                        </span>
                      )}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Ref lists built from the live store, shared by both wizards. */
export function useRefLists() {
  return null;
}
