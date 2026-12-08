import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { WidgetShell } from "./shell";
import { snapshotText, textTable } from "./snapshot";
import { STUDENTS, type StudentRow } from "./data";

const FIELDS: { key: keyof StudentRow; label: string }[] = [
  { key: "id", label: "student_id" },
  { key: "name", label: "name" },
  { key: "branch", label: "branch" },
  { key: "city", label: "city" },
  { key: "credits", label: "credits" },
  { key: "score", label: "score" },
  { key: "fee", label: "fee_status" },
];

type WhereKey = "none" | "cse" | "score60" | "due" | "credits20";

const WHERE: Record<WhereKey, { label: string; sql: string; fn: (r: StudentRow) => boolean }> = {
  none: { label: "No filter", sql: "", fn: () => true },
  cse: { label: "branch = 'CSE'", sql: "WHERE branch = 'CSE'", fn: (r) => r.branch === "CSE" },
  score60: { label: "score < 60", sql: "WHERE score < 60", fn: (r) => r.score < 60 },
  due: { label: "fee_status = 'Due'", sql: "WHERE fee_status = 'Due'", fn: (r) => r.fee === "Due" },
  credits20: { label: "credits >= 20", sql: "WHERE credits >= 20", fn: (r) => r.credits >= 20 },
};

type OrderKey = "none" | "score_desc" | "score_asc" | "name_asc";

const ORDER: Record<OrderKey, { label: string; sql: string }> = {
  none: { label: "Original order", sql: "" },
  score_desc: { label: "score (high → low)", sql: "ORDER BY score DESC" },
  score_asc: { label: "score (low → high)", sql: "ORDER BY score ASC" },
  name_asc: { label: "name (A → Z)", sql: "ORDER BY name ASC" },
};

export function QueryPlayground({
  acked,
  onAck,
}: {
  acked: boolean;
  onAck: () => void;
}) {
  const [cols, setCols] = useState<(keyof StudentRow)[]>(["name", "branch", "score"]);
  const [where, setWhere] = useState<WhereKey>("score60");
  const [order, setOrder] = useState<OrderKey>("score_asc");

  const result = useMemo(() => {
    const rows = STUDENTS.filter(WHERE[where].fn);
    const sorted = [...rows];
    if (order === "score_desc") sorted.sort((a, b) => b.score - a.score);
    if (order === "score_asc") sorted.sort((a, b) => a.score - b.score);
    if (order === "name_asc") sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [where, order]);

  const selectList = cols.length ? cols.map((c) => fieldLabel(c)).join(", ") : "*";
  const sql = [`SELECT ${selectList}`, "FROM students", WHERE[where].sql, ORDER[order].sql]
    .filter(Boolean)
    .join("\n");

  const toggleCol = (k: keyof StudentRow) =>
    setCols((prev) => (prev.includes(k) ? prev.filter((c) => c !== k) : [...prev, k]));

  const shown = cols.length ? cols : FIELDS.map((f) => f.key);

  return (
    <WidgetShell
      title="Query playground — ask the database a question"
      prompt="Pick the columns you want, add a condition, choose an order. The SQL updates as you build it, and the result set below is computed live from the same 8 rows."
      acked={acked}
      onAck={onAck}
      onReset={() => {
        setCols(["name", "branch", "score"]);
        setWhere("score60");
        setOrder("score_asc");
      }}
      askPrompt={`I built this query in the playground:\n${sql};\nIt returned ${result.length} row(s). Walk me through how the database processes exactly this query and why these rows came back.`}
      snapshot={() =>
        snapshotText([
          'Activity: query playground over the table "students" (8 rows).',
          `Query the student has built:\n${sql};`,
          `Condition chosen: ${WHERE[where].label}. Order: ${ORDER[order].label}. Columns selected: ${selectList}.`,
          `Result set on screen (${result.length} row(s)):\n${textTable(
            shown.map((c) => fieldLabel(c)),
            result.map((r) => shown.map((c) => r[c])),
          )}`,
        ])
      }
    >
      <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-3">
          <div>
            <Label>Select columns</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {FIELDS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => toggleCol(f.key)}
                  className={cn(
                    "rounded-md border px-2 py-1 font-mono text-[11px] transition-colors",
                    cols.includes(f.key)
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Where</Label>
            <select
              value={where}
              onChange={(e) => setWhere(e.target.value as WhereKey)}
              className="mt-1.5 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
            >
              {(Object.keys(WHERE) as WhereKey[]).map((k) => (
                <option key={k} value={k}>
                  {WHERE[k].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>Order by</Label>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as OrderKey)}
              className="mt-1.5 w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
            >
              {(Object.keys(ORDER) as OrderKey[]).map((k) => (
                <option key={k} value={k}>
                  {ORDER[k].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <figure className="overflow-hidden rounded-lg border border-border bg-foreground/95">
            <figcaption className="border-b border-white/10 px-3 py-1.5 text-[10px] uppercase tracking-wider text-background/60">
              Generated SQL
            </figcaption>
            <pre className="overflow-x-auto px-3 py-2.5 text-[12px] leading-relaxed text-background">
              <code>{sql};</code>
            </pre>
          </figure>

          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Result set
              </span>
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {result.length} row{result.length === 1 ? "" : "s"} returned
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-muted/20">
                    {shown.map((c) => (
                      <th
                        key={c}
                        className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground"
                      >
                        {fieldLabel(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.length === 0 && (
                    <tr>
                      <td
                        colSpan={shown.length}
                        className="px-2.5 py-4 text-center text-xs text-muted-foreground"
                      >
                        No rows match this condition — an empty result is still a valid answer.
                      </td>
                    </tr>
                  )}
                  {result.map((r) => (
                    <tr key={r.id} className="border-t border-border">
                      {shown.map((c) => (
                        <td key={c} className="whitespace-nowrap px-2.5 py-1.5 text-xs text-foreground/85">
                          {String(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </WidgetShell>
  );
}

function fieldLabel(k: keyof StudentRow) {
  return FIELDS.find((f) => f.key === k)?.label ?? String(k);
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </span>
  );
}
