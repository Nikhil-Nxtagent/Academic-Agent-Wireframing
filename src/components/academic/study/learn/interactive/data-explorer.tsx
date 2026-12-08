import { useMemo, useState } from "react";
import { ArrowDownUp, Lightbulb } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetShell, Segmented } from "./shell";
import { snapshotText, textTable } from "./snapshot";
import { COLUMNS, STUDENTS, type StudentRow } from "./data";

type SortKey = keyof StudentRow;

export function DataExplorer({
  acked,
  onAck,
}: {
  acked: boolean;
  onAck: () => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "id",
    dir: "asc",
  });
  const [branch, setBranch] = useState<"all" | "CSE" | "ECE" | "MECH">("all");
  const [selected, setSelected] = useState<string[]>([]);

  const rows = useMemo(() => {
    const filtered = STUDENTS.filter((s) => branch === "all" || s.branch === branch);
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [branch, sort]);

  const picked = STUDENTS.filter((s) => selected.includes(s.id));
  const avg = picked.length
    ? Math.round(picked.reduce((n, s) => n + s.score, 0) / picked.length)
    : 0;
  const due = picked.filter((s) => s.fee === "Due").length;
  const atRisk = picked.filter((s) => s.score < 60).length;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  return (
    <WidgetShell
      title="From rows to insight — student records"
      prompt="Sort a column, filter a branch, then tick a few rows. The panel on the right turns the raw rows (data) into a statement someone can act on (information)."
      acked={acked}
      onAck={onAck}
      onReset={() => {
        setSelected([]);
        setBranch("all");
        setSort({ key: "id", dir: "asc" });
      }}
      askPrompt={`I'm looking at the student records table${branch === "all" ? "" : ` filtered to ${branch}`}, sorted by ${sort.key} (${sort.dir}), with ${picked.length} row${picked.length === 1 ? "" : "s"} selected. Using exactly these rows, explain how this raw data becomes information.`}
      snapshot={() =>
        snapshotText([
          `Activity: student records explorer (table "students").`,
          `Filter: branch = ${branch === "all" ? "all branches" : branch}. Sort: ${sort.key} ${sort.dir}. ${rows.length} row(s) currently displayed.`,
          `Rows on screen:\n${textTable(
            COLUMNS.map((c) => c.label),
            rows.map((r) => COLUMNS.map((c) => r[c.key])),
          )}`,
          picked.length
            ? `Rows the student has ticked (${picked.length}): ${picked
                .map((p) => `${p.id} ${p.name}`)
                .join(", ")}. Derived panel shows: average score ${avg}%, fees pending ${due}, below 60% ${atRisk}.`
            : "No rows are ticked yet, so the derived-information panel is empty.",
        ])
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          label="Branch"
          value={branch}
          onChange={setBranch}
          options={[
            { value: "all", label: "All" },
            { value: "CSE", label: "CSE" },
            { value: "ECE", label: "ECE" },
            { value: "MECH", label: "MECH" },
          ]}
        />
        <span className="text-[11px] text-muted-foreground">
          {rows.length} row{rows.length === 1 ? "" : "s"} shown
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-muted/50">
                  <th className="w-8 px-2 py-2" />
                  {COLUMNS.map((c) => {
                    const active = sort.key === c.key;
                    return (
                      <th key={c.key} className="whitespace-nowrap px-2 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSort((s) =>
                              s.key === c.key
                                ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" }
                                : { key: c.key, dir: "asc" },
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider transition-colors",
                            active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {c.label}
                          <ArrowDownUp className="h-3 w-3 opacity-70" />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const on = selected.includes(r.id);
                  return (
                    <tr
                      key={r.id}
                      onClick={() => toggle(r.id)}
                      className={cn(
                        "cursor-pointer border-t border-border transition-colors",
                        on ? "bg-primary/10" : "hover:bg-muted/40",
                      )}
                    >
                      <td className="px-2 py-2">
                        <span
                          className={cn(
                            "grid h-3.5 w-3.5 place-items-center rounded border",
                            on ? "border-primary bg-primary" : "border-border",
                          )}
                        >
                          {on && (
                            <span className="h-1.5 w-1.5 rounded-[1px] bg-primary-foreground" />
                          )}
                        </span>
                      </td>
                      {COLUMNS.map((c) => (
                        <td
                          key={c.key}
                          className={cn(
                            "whitespace-nowrap px-2 py-2 text-xs",
                            c.key === "name"
                              ? "font-medium text-foreground"
                              : "text-muted-foreground",
                            c.key === "score" && r.score < 60 && "font-semibold text-red-600",
                          )}
                        >
                          {String(r[c.key])}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-primary/25 bg-card p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
            Information derived
          </div>
          {picked.length === 0 ? (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Nothing selected yet. On its own, the table on the left is just{" "}
              <strong className="text-foreground">data</strong> — symbols with no
              context. Select rows to give it context and purpose.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              <Metric label="Students selected" value={String(picked.length)} />
              <Metric label="Average score" value={`${avg}%`} />
              <Metric label="Fees pending" value={String(due)} />
              <Metric label="Below 60%" value={String(atRisk)} />
              <div className="rounded-md bg-primary/10 p-2.5">
                <div className="flex items-start gap-2">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <p className="text-[11px] leading-relaxed text-foreground/85">
                    {atRisk > 0
                      ? `${atRisk} of ${picked.length} selected students are below 60% — schedule a remedial session and clear ${due} pending fee record${due === 1 ? "" : "s"}.`
                      : `All ${picked.length} selected students are at or above 60%, averaging ${avg}%. This cohort is on track.`}
                  </p>
                </div>
              </div>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                That sentence is information: processed, contextual, and it supports a
                decision.
              </p>
            </div>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border bg-background px-2.5 py-1.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-xs font-semibold tabular-nums text-foreground">{value}</span>
    </div>
  );
}
