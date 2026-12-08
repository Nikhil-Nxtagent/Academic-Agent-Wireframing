import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Lock, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CATEGORIES,
  HISTORY,
  MONTHS,
  STATUS_LABEL,
  getRoleScore,
  getStatus,
  isLocked,
  scoreColorClass,
  statusClasses,
  type Category,
  type RoleId,
} from "./readiness-data";

import { CategoryDetailDialog } from "./category-detail-dialog";

export function CategoryKpis({ role = "general" }: { role?: RoleId }) {
  const [openId, setOpenId] = useState<Category["id"] | null>(null);


  return (
    <>
      <Card className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Readiness over time
            </h3>
            <p className="text-sm text-muted-foreground">
              Monthly snapshots per category. Click a category to see how the
              score is composed.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[160px]">Category</TableHead>
                {MONTHS.map((m, i) => (
                  <TableHead
                    key={m}
                    className={cn(
                      "text-right",
                      i === MONTHS.length - 1 && "text-foreground",
                    )}
                  >
                    {m}
                  </TableHead>
                ))}
                <TableHead className="text-right">Target</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {CATEGORIES.map((c) => {
                const locked = isLocked(c);
                const roleScore = getRoleScore(c.id, role);
                const baseHistory = HISTORY[c.id] ?? [];
                const history = baseHistory.map((v, idx) =>
                  idx === baseHistory.length - 1 ? roleScore.current : v,
                );
                const last = history[history.length - 1] ?? roleScore.current;
                const prev = history[history.length - 2];
                const status = getStatus(last);



                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">
                      {locked ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Lock className="h-3.5 w-3.5" />
                          {c.shortLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOpenId(c.id)}
                          className="group inline-flex items-center gap-1.5 rounded-sm text-foreground transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Open ${c.label} details`}
                        >
                          {c.shortLabel}
                          <span className="text-[10px] font-normal text-muted-foreground">
                            {c.weight}%
                          </span>
                          <ArrowUpRight className="h-3 w-3 text-muted-foreground transition-colors group-hover:text-primary" />
                        </button>
                      )}
                    </TableCell>

                    {MONTHS.map((m, i) => {
                      const v = history[i];
                      const isLast = i === MONTHS.length - 1;
                      if (locked || v == null) {
                        return (
                          <TableCell
                            key={m}
                            className="text-right text-muted-foreground"
                          >
                            —
                          </TableCell>
                        );
                      }
                      return (
                        <TableCell key={m} className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <span
                              className={cn(
                                "tabular-nums",
                                isLast
                                  ? cn("font-semibold", scoreColorClass(v))
                                  : "text-muted-foreground",
                              )}
                            >
                              {v}
                            </span>
                            {isLast && <DeltaPill delta={getDelta(v, prev)} />}
                          </div>
                        </TableCell>
                      );
                    })}

                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {locked ? "—" : roleScore.target}
                    </TableCell>

                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-medium",
                          locked
                            ? "border-border bg-muted text-muted-foreground"
                            : statusClasses(status),
                        )}
                      >
                        {locked ? "Not enabled" : STATUS_LABEL[status]}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      <CategoryDetailDialog
        categoryId={openId}
        open={openId !== null}
        onOpenChange={(o) => !o && setOpenId(null)}
      />
    </>
  );
}

function getDelta(current: number, previous?: number): number | null {
  if (previous == null) return null;
  return current - previous;
}

function DeltaPill({ delta }: { delta: number | null }) {
  if (delta == null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  if (delta === 0) {
    return (
      <span className="inline-flex items-center text-xs text-muted-foreground">
        <Minus className="h-3 w-3" />
      </span>
    );
  }
  const positive = delta > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        positive
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-destructive",
      )}
    >
      {positive ? (
        <ArrowUp className="h-3 w-3" />
      ) : (
        <ArrowDown className="h-3 w-3" />
      )}
      {positive ? "+" : ""}
      {delta}
    </span>
  );
}
