import { useState } from "react";
import { AlertTriangle, CheckCircle2, Play, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetShell } from "./shell";
import { snapshotText } from "./snapshot";

type ActionKey = "update" | "delete" | "concurrent" | "crash" | "constraint";

type Outcome = { ok: boolean; title: string; detail: string };

const ACTIONS: {
  key: ActionKey;
  label: string;
  desc: string;
  file: Outcome;
  dbms: Outcome;
  fileRows: string[];
  dbmsRows: string[];
}[] = [
  {
    key: "update",
    label: "Change Diya's city to Pune",
    desc: "Her address exists in the admissions file, the hostel file and the exam file.",
    fileRows: [
      "admissions.csv → Diya Rao, Pune",
      "hostel.txt → Diya Rao, Hyderabad",
      "exams.dat → Diya Rao, Hyderabad",
    ],
    dbmsRows: ["students → Diya Rao, Pune (single copy, referenced everywhere)"],
    file: {
      ok: false,
      title: "Data inconsistency",
      detail:
        "Only one of the three copies was updated. Two files still say Hyderabad — the same fact now has two different answers.",
    },
    dbms: {
      ok: true,
      title: "One fact, one place",
      detail:
        "The city is stored once. Every module reads the same row, so the update is visible everywhere instantly.",
    },
  },
  {
    key: "constraint",
    label: "Insert a student with no branch",
    desc: "A clerk saves a record with a blank branch and a duplicate ID.",
    fileRows: [
      "admissions.csv → S104,,,, (accepted)",
      "admissions.csv → S104 appears twice",
    ],
    dbmsRows: [
      "INSERT rejected: NOT NULL violation on branch",
      "INSERT rejected: PRIMARY KEY duplicate S104",
    ],
    file: {
      ok: false,
      title: "No integrity checks",
      detail:
        "A flat file accepts anything you write to it. Bad rows are discovered months later during reporting.",
    },
    dbms: {
      ok: true,
      title: "Constraints enforced at write time",
      detail:
        "NOT NULL and PRIMARY KEY are declared once in the schema and the engine refuses any write that breaks them.",
    },
  },
  {
    key: "concurrent",
    label: "Two clerks edit the same fee at once",
    desc: "Both read a balance of 20,000. One posts 5,000, the other posts 8,000.",
    fileRows: [
      "Clerk A writes balance = 15,000",
      "Clerk B overwrites balance = 12,000",
      "Final file → 12,000 (A's payment vanished)",
    ],
    dbmsRows: [
      "Clerk A: BEGIN → lock row → balance = 15,000 → COMMIT",
      "Clerk B: waits → reads 15,000 → balance = 7,000 → COMMIT",
    ],
    file: {
      ok: false,
      title: "Lost update",
      detail:
        "Last writer wins. A 5,000 payment silently disappears with no error and no trace.",
    },
    dbms: {
      ok: true,
      title: "Concurrency control",
      detail:
        "Locking / isolation serialises the two transactions, so both payments are applied to the correct balance.",
    },
  },
  {
    key: "crash",
    label: "Power fails mid fee transfer",
    desc: "Debit the student wallet, credit the fee account — the machine dies in between.",
    fileRows: [
      "wallet.txt → debited 5,000",
      "fees.txt → not credited",
      "Money exists nowhere",
    ],
    dbmsRows: [
      "BEGIN → debit → (crash)",
      "On restart: log replay → ROLLBACK",
      "wallet restored, fees unchanged",
    ],
    file: {
      ok: false,
      title: "No atomicity",
      detail:
        "Half the operation survived. Somebody has to reconcile the files by hand.",
    },
    dbms: {
      ok: true,
      title: "Atomic + durable",
      detail:
        "The write-ahead log lets recovery undo the partial transaction. All of it happens, or none of it does.",
    },
  },
  {
    key: "delete",
    label: "Delete a student who has enrolments",
    desc: "Remove S103 while three course enrolments still point at that ID.",
    fileRows: [
      "students.csv → S103 removed",
      "enrolments.csv → 3 rows still reference S103",
    ],
    dbmsRows: [
      "DELETE blocked: FOREIGN KEY enrolments.student_id → students.id",
      "Or ON DELETE CASCADE removes the children in the same transaction",
    ],
    file: {
      ok: false,
      title: "Orphan records",
      detail: "Reports now count enrolments for a student who does not exist.",
    },
    dbms: {
      ok: true,
      title: "Referential integrity",
      detail:
        "The relationship is declared in the schema, so the engine either blocks the delete or cascades it cleanly.",
    },
  },
];

export function FsVsDbms({ acked, onAck }: { acked: boolean; onAck: () => void }) {
  const [active, setActive] = useState<ActionKey | null>(null);
  const current = ACTIONS.find((a) => a.key === active) ?? null;

  return (
    <WidgetShell
      title="File system vs DBMS — run the same operation on both"
      prompt="Pick an operation. The left pane is a folder of flat files; the right pane is the same data inside a DBMS. Watch what each one does with the request."
      acked={acked}
      onAck={onAck}
      onReset={() => setActive(null)}
      askPrompt={
        current
          ? `In this side-by-side widget I ran "${current.label}". The file-system side shows "${current.file.title}" and the DBMS side "${current.dbms.title}". Explain exactly what happened on each side and why.`
          : "Compare how a file system and a DBMS handle the same operation, using the scenarios in this widget."
      }
      snapshot={() =>
        snapshotText([
          "Activity: file system vs DBMS side-by-side runner.",
          `Available operations: ${ACTIONS.map((a) => a.label).join("; ")}.`,
          current
            ? `Operation currently run: "${current.label}" — ${current.desc}\n\nFILE SYSTEM pane:\n${current.fileRows.join("\n")}\nOutcome: ${current.file.title} — ${current.file.detail}\n\nDBMS pane:\n${current.dbmsRows.join("\n")}\nOutcome: ${current.dbms.title} — ${current.dbms.detail}`
            : "No operation has been run yet; both panes are idle.",
        ])
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {ACTIONS.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() => setActive(a.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              active === a.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground",
            )}
          >
            <Play className="h-3 w-3" />
            {a.label}
          </button>
        ))}
      </div>

      {current && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{current.desc}</p>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Pane
          title="Flat files"
          subtitle="students.csv · hostel.txt · exams.dat"
          rows={current?.fileRows}
          outcome={current?.file}
        />
        <Pane
          title="DBMS"
          subtitle="single schema · constraints · transactions"
          rows={current?.dbmsRows}
          outcome={current?.dbms}
        />
      </div>
    </WidgetShell>
  );
}

function Pane({
  title,
  subtitle,
  rows,
  outcome,
}: {
  title: string;
  subtitle: string;
  rows?: string[];
  outcome?: Outcome;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-background",
        outcome ? (outcome.ok ? "border-emerald-500/40" : "border-red-500/40") : "border-border",
      )}
    >
      <div className="border-b border-border bg-muted/40 px-3 py-2">
        <div className="text-xs font-semibold text-foreground">{title}</div>
        <div className="text-[10px] text-muted-foreground">{subtitle}</div>
      </div>
      <div className="space-y-1.5 p-3">
        {!rows && (
          <p className="text-[11px] text-muted-foreground">
            Choose an operation above to run it here.
          </p>
        )}
        {rows?.map((r, i) => (
          <div
            key={i}
            className="rounded-md bg-muted/40 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-foreground/85"
          >
            {r}
          </div>
        ))}
        {outcome && (
          <div
            className={cn(
              "mt-2 rounded-md p-2.5",
              outcome.ok ? "bg-emerald-500/10" : "bg-red-500/10",
            )}
          >
            <div className="flex items-start gap-2">
              {outcome.ok ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
              )}
              <div>
                <div
                  className={cn(
                    "text-[11px] font-semibold",
                    outcome.ok ? "text-emerald-700" : "text-red-700",
                  )}
                >
                  {outcome.title}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-foreground/80">
                  {outcome.detail}
                </p>
              </div>
            </div>
          </div>
        )}
        {!outcome && rows && (
          <div className="flex items-center gap-1.5 text-[11px] text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Running…
          </div>
        )}
      </div>
    </div>
  );
}
