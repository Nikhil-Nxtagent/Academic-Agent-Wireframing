import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetShell, Segmented } from "./shell";
import { snapshotText } from "./snapshot";

/* ------------------------------ Query pipeline ----------------------------- */

const STAGES = [
  {
    key: "parser",
    label: "Parser",
    what: "Checks the SQL text is grammatically valid and turns it into a parse tree.",
    output: "Parse tree: SELECT → [name, score] · FROM → students · WHERE → score < 60",
    fails: "Syntax error: unexpected token 'SELCT'",
  },
  {
    key: "catalog",
    label: "Catalog / semantic check",
    what: "Resolves table and column names against the system catalog and checks your privileges.",
    output: "students → OID 16482 · columns name(varchar), score(int) exist · SELECT granted",
    fails: "Error: column \"scores\" does not exist",
  },
  {
    key: "optimizer",
    label: "Query optimizer",
    what: "Enumerates equivalent plans and costs them using table statistics.",
    output: "Seq scan cost 1.08 vs index scan cost 4.21 → chooses Seq Scan (table is tiny)",
    fails: "Plan cost explodes when statistics are stale",
  },
  {
    key: "executor",
    label: "Execution engine",
    what: "Runs the chosen plan operator by operator, pulling rows upward.",
    output: "Filter(score < 60) ← SeqScan(students) → 2 rows qualify",
    fails: "Runtime error: division by zero in projection",
  },
  {
    key: "buffer",
    label: "Buffer manager",
    what: "Serves the pages the executor needs from memory, reading disk only on a miss.",
    output: "Page 0 hit in buffer pool · Page 1 miss → read from disk (8 KB)",
    fails: "Cache thrashing when working set exceeds the pool",
  },
  {
    key: "storage",
    label: "Storage manager",
    what: "Maps pages to physical blocks and writes changes through the log first.",
    output: "students.dat blocks 0–1 · WAL flushed to LSN 4712",
    fails: "Disk full — write-ahead log cannot extend",
  },
];

export function QueryPipeline({ acked, onAck }: { acked: boolean; onAck: () => void }) {
  const [step, setStep] = useState(0);

  return (
    <WidgetShell
      title="Trace a query through the engine"
      prompt="SELECT name, score FROM students WHERE score < 60; — step through the components that touch it, in order, and see what each one hands to the next."
      acked={acked}
      onAck={onAck}
      onReset={() => setStep(0)}
      askPrompt={`I'm on step ${step + 1} of the query pipeline — the ${STAGES[step]!.label}. Explain what it does to "SELECT name, score FROM students WHERE score < 60;" and what it hands to the next component.`}
      snapshot={() =>
        snapshotText([
          'Activity: query pipeline tracer for the query "SELECT name, score FROM students WHERE score < 60;".',
          `Stages in order: ${STAGES.map((s2, i) => `${i + 1}. ${s2.label}`).join(" → ")}.`,
          `Current stage on screen: ${step + 1}. ${STAGES[step]!.label}\nWhat it does: ${STAGES[step]!.what}\nOutput shown: ${STAGES[step]!.output}\nTypical failure shown: ${STAGES[step]!.fails}`,
        ])
      }
    >
      <div className="flex flex-wrap items-center gap-1">
        {STAGES.map((s, i) => (
          <div key={s.key} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setStep(i)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                i === step
                  ? "border-primary bg-primary text-primary-foreground"
                  : i < step
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
            {i < STAGES.length - 1 && (
              <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" />
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-lg border border-border bg-background p-3">
        <div className="text-xs font-semibold text-foreground">
          {step + 1}. {STAGES[step].label}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {STAGES[step].what}
        </p>
        <div className="mt-2 rounded-md bg-muted/50 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-foreground/85">
          {STAGES[step].output}
        </div>
        <div className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800">
          If this stage fails: {STAGES[step].fails}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            Back
          </button>
          <button
            type="button"
            disabled={step === STAGES.length - 1}
            onClick={() => setStep((s) => Math.min(STAGES.length - 1, s + 1))}
            className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
          >
            Next stage
          </button>
          <span className="text-[10px] text-muted-foreground">
            {step + 1} of {STAGES.length}
          </span>
        </div>
      </div>
    </WidgetShell>
  );
}

/* ------------------------------- Tier switcher ------------------------------ */

type Tier = "1" | "2" | "3";

const TIERS: Record<
  Tier,
  {
    name: string;
    layers: { label: string; detail: string }[];
    pros: string[];
    cons: string[];
    example: string;
  }
> = {
  "1": {
    name: "One-tier",
    layers: [
      { label: "User + application + database", detail: "All three sit on one machine" },
    ],
    pros: ["Fastest possible access — no network", "Trivial to set up", "Good for learning and local tools"],
    cons: ["One user at a time", "No remote access", "Backup and security are manual"],
    example: "SQLite inside a mobile app, or a local MySQL used directly by the developer.",
  },
  "2": {
    name: "Two-tier (client–server)",
    layers: [
      { label: "Client application", detail: "UI + business logic, holds DB credentials" },
      { label: "Database server", detail: "Stores data, executes SQL sent over the network" },
    ],
    pros: ["Many clients share one consistent database", "Simpler than three-tier", "Direct SQL, low latency"],
    cons: [
      "Every client holds DB credentials",
      "Business logic duplicated per client",
      "Connections don't scale past a few hundred clients",
    ],
    example: "A campus fee-counter desktop app connecting straight to the college database.",
  },
  "3": {
    name: "Three-tier",
    layers: [
      { label: "Presentation tier", detail: "Browser or mobile app — no DB credentials" },
      { label: "Application tier", detail: "API server holds business rules, validation, auth" },
      { label: "Data tier", detail: "Database engine, reachable only from the app tier" },
    ],
    pros: [
      "Database is never exposed to the client",
      "Business rules live in one place",
      "Each tier scales independently",
    ],
    cons: ["More moving parts", "Extra network hop adds latency", "Harder to debug end to end"],
    example: "This learning portal: browser → API service → managed Postgres.",
  },
};

export function TierSwitcher({ acked, onAck }: { acked: boolean; onAck: () => void }) {
  const [tier, setTier] = useState<Tier>("3");
  const t = TIERS[tier];

  return (
    <WidgetShell
      title="Architecture tiers — move the pieces apart"
      prompt="Switch between one-, two- and three-tier setups. Notice what moves out of the client each time, and what that buys you."
      acked={acked}
      onAck={onAck}
      onReset={() => setTier("3")}
      askPrompt={`I'm looking at the ${t.name} architecture in this widget. Explain these exact layers and the trade-offs listed here.`}
      snapshot={() =>
        snapshotText([
          "Activity: architecture tier switcher (one-tier / two-tier / three-tier).",
          `Currently showing: ${t.name}.`,
          `Layers on screen:\n${t.layers.map((l) => `- ${l.label}: ${l.detail}`).join("\n")}`,
          `Pros listed: ${t.pros.join("; ")}`,
          `Cons listed: ${t.cons.join("; ")}`,
          `Example given: ${t.example}`,
        ])
      }
    >
      <Segmented
        label="Tier"
        value={tier}
        onChange={setTier}
        options={[
          { value: "1", label: "One-tier" },
          { value: "2", label: "Two-tier" },
          { value: "3", label: "Three-tier" },
        ]}
      />

      <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr]">
        <div className="space-y-2">
          {t.layers.map((l, i) => (
            <div key={l.label}>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <div className="text-xs font-semibold text-foreground">{l.label}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{l.detail}</div>
              </div>
              {i < t.layers.length - 1 && (
                <div className="my-1 flex justify-center">
                  <span className="text-[10px] font-mono text-muted-foreground">↕ network</span>
                </div>
              )}
            </div>
          ))}
          <p className="pt-1 text-[11px] leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Example:</strong> {t.example}
          </p>
        </div>

        <div className="grid gap-2">
          <List title="Strengths" tone="good" items={t.pros} />
          <List title="Trade-offs" tone="bad" items={t.cons} />
        </div>
      </div>
    </WidgetShell>
  );
}

function List({
  title,
  tone,
  items,
}: {
  title: string;
  tone: "good" | "bad";
  items: string[];
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        tone === "good"
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-amber-500/30 bg-amber-500/5",
      )}
    >
      <div
        className={cn(
          "text-[10px] font-semibold uppercase tracking-wider",
          tone === "good" ? "text-emerald-700" : "text-amber-700",
        )}
      >
        {title}
      </div>
      <ul className="mt-1.5 space-y-1">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-foreground/85">
            <span
              className={cn(
                "mt-1.5 h-1 w-1 shrink-0 rounded-full",
                tone === "good" ? "bg-emerald-600" : "bg-amber-600",
              )}
            />
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

