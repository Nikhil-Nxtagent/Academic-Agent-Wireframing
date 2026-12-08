import { useState } from "react";
import { Database, HardDrive, Layers } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetShell } from "./shell";
import { snapshotText } from "./snapshot";
import { STUDENTS } from "./data";

type Level = "file" | "page" | "record";

const LEVELS: { key: Level; label: string; blurb: string }[] = [
  {
    key: "file",
    label: "File / heap",
    blurb:
      "A table lives in one or more files on disk. The engine never reads a file byte by byte — it addresses it as a numbered sequence of fixed-size pages.",
  },
  {
    key: "page",
    label: "Page (8 KB block)",
    blurb:
      "A page is the unit of I/O and the unit of caching in the buffer pool. It has a header, a slot directory pointing at each record, and free space that grows from the middle.",
  },
  {
    key: "record",
    label: "Record / tuple",
    blurb:
      "Inside a slot sits one row: a small header plus each column's value. Variable-length columns store an offset, which is why row order on disk rarely matches insert order after updates.",
  },
];

export function StorageViewer({ acked, onAck }: { acked: boolean; onAck: () => void }) {
  const [level, setLevel] = useState<Level>("file");
  const [slot, setSlot] = useState(0);
  const row = STUDENTS[slot % STUDENTS.length];
  const meta = LEVELS.find((l) => l.key === level)!;

  return (
    <WidgetShell
      title="Zoom into storage — file → page → record"
      prompt="Click through the three zoom levels to see where a row physically lives, then select a slot to inspect the bytes the storage manager hands back."
      acked={acked}
      onAck={onAck}
      onReset={() => {
        setLevel("file");
        setSlot(0);
      }}
      askPrompt={`I'm on the "${meta.label}" zoom level of the storage viewer, inspecting slot ${slot} (${row?.name ?? ""}). Explain what I'm looking at here and how it maps to the level above and below.`}
      snapshot={() =>
        snapshotText([
          "Activity: storage zoom viewer for the table \"students\" stored in students.dat (6 pages of 8 KB).",
          `Current zoom level: ${meta.label} — ${meta.blurb}`,
          `Selected slot: ${slot}. The record in that slot is: ${row ? `${row.id} | ${row.name} | ${row.branch} | ${row.city} | credits ${row.credits} | score ${row.score} | fee ${row.fee}` : "none"}`,
        ])
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {LEVELS.map((l, i) => (
          <button
            key={l.key}
            type="button"
            onClick={() => setLevel(l.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              level === l.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="grid h-4 w-4 place-items-center rounded bg-black/10 text-[9px]">
              {i + 1}
            </span>
            {l.label}
          </button>
        ))}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{meta.blurb}</p>

      <div className="mt-3 rounded-lg border border-border bg-background p-3">
        {level === "file" && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <HardDrive className="h-3.5 w-3.5 text-primary" />
              students.dat — 6 pages
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setLevel("page")}
                  className={cn(
                    "rounded-md border p-2 text-left transition-colors hover:border-primary/50",
                    i === 0 ? "border-primary/50 bg-primary/5" : "border-border",
                  )}
                >
                  <div className="text-[10px] font-semibold text-foreground">Page {i}</div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${[92, 88, 74, 61, 45, 12][i]}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[9px] text-muted-foreground">
                    {[92, 88, 74, 61, 45, 12][i]}% full
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {level === "page" && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" />
              Page 0 — 8192 bytes
            </div>
            <div className="overflow-hidden rounded-md border border-border">
              <div className="bg-primary/15 px-2.5 py-1.5 font-mono text-[10px] text-foreground/80">
                header · page_id=0 · lsn=4711 · free_space=612B
              </div>
              <div className="grid grid-cols-4 gap-1 bg-muted/30 p-2 sm:grid-cols-8">
                {STUDENTS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSlot(i);
                      setLevel("record");
                    }}
                    className={cn(
                      "rounded border px-1.5 py-1 text-[10px] font-mono transition-colors",
                      slot === i
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    slot {i}
                  </button>
                ))}
              </div>
              <div className="border-t border-dashed border-border bg-background px-2.5 py-2 text-center font-mono text-[10px] text-muted-foreground">
                free space (612 bytes) — new rows fill inward from here
              </div>
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Click a slot to open the record it points to.
            </p>
          </div>
        )}

        {level === "record" && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <Database className="h-3.5 w-3.5 text-primary" />
              Page 0 · slot {slot} · rowid (0, {slot})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Column
                    </th>
                    <th className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Value
                    </th>
                    <th className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      Stored as
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <Cell name="student_id" value={row.id} stored="char(4) · 4 B fixed" />
                  <Cell name="name" value={row.name} stored={`varchar · ${row.name.length} B + 1 B length`} />
                  <Cell name="branch" value={row.branch} stored="varchar · dictionary-friendly" />
                  <Cell name="city" value={row.city} stored={`varchar · ${row.city.length} B + 1 B length`} />
                  <Cell name="credits" value={String(row.credits)} stored="int · 4 B" />
                  <Cell name="score" value={String(row.score)} stored="int · 4 B" />
                  <Cell name="fee_status" value={row.fee} stored="enum · 1 B" />
                </tbody>
              </table>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STUDENTS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlot(i)}
                  className={cn(
                    "rounded border px-2 py-0.5 font-mono text-[10px] transition-colors",
                    slot === i
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </WidgetShell>
  );
}

function Cell({ name, value, stored }: { name: string; value: string; stored: string }) {
  return (
    <tr className="border-t border-border">
      <td className="px-2 py-1.5 font-mono text-[11px] text-primary">{name}</td>
      <td className="px-2 py-1.5 text-xs font-medium text-foreground">{value}</td>
      <td className="px-2 py-1.5 font-mono text-[10px] text-muted-foreground">{stored}</td>
    </tr>
  );
}
