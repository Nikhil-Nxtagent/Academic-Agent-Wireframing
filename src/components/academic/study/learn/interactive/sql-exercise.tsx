import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Play, RotateCcw, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetShell } from "./shell";
import { TABLES } from "./exercise-data";
import { snapshotText, textTable } from "./snapshot";
import { runQuery, sameResult, type QueryResult } from "./sql-engine";

export type ExerciseTask = { prompt: string; solution: string; hint?: string };

export type SqlExerciseProps = {
  title: string;
  intro?: string;
  tableName: string;
  starterQuery: string;
  tasks: ExerciseTask[];
  /** "engine" adds an execution-trace panel; "integrity" frames tasks as rule checks. */
  mode?: "plain" | "integrity" | "engine";
  indexColumn?: string;
  acked: boolean;
  onAck: () => void;
};

export function SqlExercise({
  title,
  intro,
  tableName,
  starterQuery,
  tasks,
  mode = "plain",
  indexColumn,
  acked,
  onAck,
}: SqlExerciseProps) {
  const table = TABLES[tableName]!;
  const [sql, setSql] = useState(starterQuery);
  const [ran, setRan] = useState(starterQuery);
  const [solved, setSolved] = useState<boolean[]>(() => tasks.map(() => false));
  const [revealed, setRevealed] = useState<boolean[]>(() => tasks.map(() => false));

  const outcome = useMemo(
    () => runQuery(ran, table, indexColumn),
    [ran, table, indexColumn],
  );

  const expected = useMemo(
    () =>
      tasks.map((t) => {
        const r = runQuery(t.solution, table, indexColumn);
        return r.ok ? r.result : null;
      }),
    [tasks, table, indexColumn],
  );

  // Mark tasks solved when the run result matches their expected result.
  useEffect(() => {
    if (!outcome.ok) return;
    setSolved((prev) => {
      let changed = false;
      const next = prev.map((was, i) => {
        const exp = expected[i];
        const now = was || (exp ? sameResult(outcome.result, exp) : false);
        if (now !== was) changed = true;
        return now;
      });
      return changed ? next : prev;
    });
  }, [outcome, expected]);

  const allSolved = solved.every(Boolean);
  const ackedRef = useRef(acked);
  ackedRef.current = acked;
  useEffect(() => {
    if (allSolved && !ackedRef.current) onAck();
  }, [allSolved, onAck]);

  const run = () => setRan(sql);
  const reset = () => {
    setSql(starterQuery);
    setRan(starterQuery);
    setSolved(tasks.map(() => false));
    setRevealed(tasks.map(() => false));
  };

  const shownResult: QueryResult | null = outcome.ok ? outcome.result : null;
  const pagesRead = shownResult
    ? shownResult.usedIndex
      ? 2
      : Math.ceil(table.rows.length / 3)
    : 0;

  return (
    <WidgetShell
      title={title}
      prompt={
        intro ??
        "Edit the query and press Run. The table below is redrawn from your query — tasks tick off automatically when the result matches."
      }
      acked={acked}
      onAck={onAck}
      onReset={reset}
      askPrompt={`I'm on the "${title}" exercise using the ${table.name} table. My current query is:\n${ran}\n${outcome.ok ? `It returned ${outcome.result.rows.length} row(s).` : `It failed with: ${outcome.error}`}\nI'm stuck on this task: ${tasks.find((t, i) => !solved[i])?.prompt ?? tasks[0]?.prompt}. Using the actual table and my query, help me — hint first, don't just give the answer.`}
      snapshot={() =>
        snapshotText([
          `Activity: SQL exercise "${title}".`,
          `Table "${table.name}" columns: ${table.columns.join(", ")}. Full contents:\n${textTable(
            table.columns,
            table.rows.map((r) => table.columns.map((c) => r[c] ?? "")),
          )}`,
          `Query currently in the editor:\n${sql}`,
          `Last query run:\n${ran}`,
          outcome.ok
            ? `Result shown on screen (${outcome.result.rows.length} row(s), ${outcome.result.scanned} row(s) scanned, index ${outcome.result.usedIndex ? `used on ${outcome.result.indexColumn}` : "not used"}):\n${textTable(outcome.result.columns, outcome.result.rows)}`
            : `The query failed with this error on screen: ${outcome.error}`,
          `Tasks: ${tasks
            .map((t, i) => `${i + 1}. [${solved[i] ? "solved" : "not solved"}] ${t.prompt}`)
            .join("\n")}`,
        ])
      }
    >
      <div className="@container grid min-w-0 gap-3 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @3xl:items-start">
        {/* ------------------------------ left pane ----------------------------- */}
        <div className="min-w-0 space-y-2.5">
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">
                Table: {table.name}
              </span>
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {shownResult ? `${shownResult.rows.length} row${shownResult.rows.length === 1 ? "" : "s"}` : "—"}
              </span>
            </div>
            <div className="max-h-64 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 bg-muted/60 backdrop-blur">
                  <tr>
                    {(shownResult?.columns ?? table.columns).map((c) => (
                      <th
                        key={c}
                        className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground"
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shownResult?.rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={shownResult.columns.length || 1}
                        className="px-2.5 py-5 text-center text-xs text-muted-foreground"
                      >
                        No rows match — an empty result is still a valid answer.
                      </td>
                    </tr>
                  )}
                  {shownResult?.rows.map((row, i) => (
                    <tr key={i} className={cn("border-t border-border", i % 2 ? "bg-muted/20" : "")}>
                      {row.map((cell, j) => (
                        <td
                          key={j}
                          className="whitespace-nowrap px-2.5 py-1.5 text-xs tabular-nums text-foreground/85"
                        >
                          {String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {!shownResult && (
                    <tr>
                      <td
                        colSpan={table.columns.length}
                        className="px-2.5 py-5 text-center text-xs text-muted-foreground"
                      >
                        Fix the query and run it again to see rows here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* editor */}
          <div className="overflow-hidden rounded-lg border border-border bg-foreground/95">
            <textarea
              value={sql}
              spellCheck={false}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                }
              }}
              rows={3}
              className="w-full resize-y bg-transparent px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-background outline-none"
            />
            <div className="flex items-center justify-between border-t border-white/10 px-2.5 py-1.5">
              <span className="text-[10px] text-background/50">⌘/Ctrl + Enter to run</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-background/60 transition-colors hover:text-background"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={run}
                  className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Play className="h-3 w-3" />
                  Run
                </button>
              </div>
            </div>
          </div>

          {!outcome.ok && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{outcome.error}</span>
            </div>
          )}

          {mode === "engine" && shownResult && (
            <div className="grid gap-2 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-4">
              <Trace
                label="Plan"
                value={shownResult.usedIndex ? "Index seek" : "Full table scan"}
                good={shownResult.usedIndex}
              />
              <Trace label="Rows examined" value={String(shownResult.scanned)} />
              <Trace label="Pages read" value={String(pagesRead)} good={pagesRead <= 2} />
              <Trace label="Rows returned" value={String(shownResult.rows.length)} />
            </div>
          )}
        </div>

        {/* ------------------------------ right pane ---------------------------- */}
        <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {mode === "integrity" ? "Rule checks" : "Tasks"}
          </div>
          <ol className="space-y-1.5">
            {tasks.map((t, i) => (
              <li
                key={i}
                className={cn(
                  "rounded-md border px-2.5 py-2 transition-colors",
                  solved[i]
                    ? "border-emerald-500/30 bg-emerald-500/[0.07]"
                    : "border-border bg-background",
                )}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold",
                      solved[i]
                        ? "bg-emerald-500 text-white"
                        : "bg-primary/10 text-primary",
                    )}
                  >
                    {solved[i] ? <Check className="h-2.5 w-2.5" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-foreground/90">
                      {bold(t.prompt)}
                    </p>
                    {!solved[i] && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {t.hint && (
                          <span className="text-[10px] text-muted-foreground">Hint: {t.hint}</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setRevealed((r) => r.map((v, k) => (k === i ? !v : v)))
                          }
                          className="text-[10px] font-medium text-primary hover:underline"
                        >
                          {revealed[i] ? "Hide solution" : "Solution"}
                        </button>
                      </div>
                    )}
                    {revealed[i] && !solved[i] && (
                      <button
                        type="button"
                        onClick={() => {
                          setSql(t.solution);
                          setRan(t.solution);
                        }}
                        className="mt-1.5 block w-full rounded bg-foreground/95 px-2 py-1 text-left font-mono text-[11px] text-background hover:opacity-90"
                      >
                        {t.solution}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-auto pt-1">
            {allSolved ? (
              <div className="flex items-center justify-center gap-2 rounded-md bg-emerald-500 px-3 py-2.5 text-sm font-semibold text-white">
                <Check className="h-4 w-4" />
                All tasks solved
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-border px-3 py-2 text-center text-[11px] text-muted-foreground">
                {solved.filter(Boolean).length} of {tasks.length} solved · solve all to complete this
                exercise
                <ChevronRight className="ml-0.5 inline h-3 w-3" />
              </div>
            )}
          </div>
        </div>
      </div>
    </WidgetShell>
  );
}

function Trace({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div>
      <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 font-mono text-xs font-semibold",
          good === undefined ? "text-foreground" : good ? "text-emerald-600" : "text-amber-600",
        )}
      >
        {value}
      </div>
    </div>
  );
}

/** Minimal **bold** renderer for task prompts. */
function bold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-foreground">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}
