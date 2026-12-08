import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { QuestionItem } from "@/data/mockStore";
import { BTL_LEVELS, btlName, type BtlCounts, assignedTotal, spreadEvenly, LEVELS, LEVEL_LABEL, type BucketCounts, type DifficultyCounts } from "@/lib/ops/buckets";

export interface BucketItem { id: string; name: string; group?: { id: string; name: string } }

interface Props {
  kind: "topic" | "chapter";
  items: BucketItem[];
  /** Questions eligible for counting (already filtered to spoken when viva is on). */
  pool: QuestionItem[];
  counts: BucketCounts;
  total: number;
  onChange: (counts: BucketCounts) => void;
}

/** Bucket selection + per-bucket counts for practice sets (topics) and assessments (chapters). */
export function BucketPicker({ kind, items, pool, counts, total, onChange }: Props) {
  const [q, setQ] = useState("");
  const stats = useMemo(() => {
    const m = new Map<string, { n: number; e: number; m: number; h: number }>();
    for (const it of items) m.set(it.id, { n: 0, e: 0, m: 0, h: 0 });
    for (const x of pool) {
      const s = m.get((kind === "topic" ? x.topicId : x.chapterId) ?? "");
      if (!s) continue;
      s.n++;
      if (x.difficulty === "easy") s.e++;
      else if (x.difficulty === "hard") s.h++;
      else s.m++;
    }
    return m;
  }, [items, pool, kind]);

  const label = (it: BucketItem) => {
    const s = stats.get(it.id)!;
    return `${it.name} — available: ${s.n} (${s.e} Easy · ${s.m} Medium · ${s.h} Hard)`;
  };
  const usable = (id: string) => (stats.get(id)?.n ?? 0) > 0;
  const selected = items.filter((it) => it.id in counts);
  const toggle = (id: string, on: boolean) => {
    const next = { ...counts };
    if (on) next[id] = next[id] ?? 0;
    else delete next[id];
    onChange(next);
  };
  const setMany = (ids: string[], on: boolean) => {
    const next = { ...counts };
    for (const id of ids.filter(usable)) {
      if (on) next[id] = next[id] ?? 0;
      else delete next[id];
    }
    onChange(next);
  };
  const allOn = (ids: string[]) => ids.filter(usable).length > 0 && ids.filter(usable).every((id) => id in counts);

  const assigned = assignedTotal(counts);
  const left = total - assigned;

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <Label className="text-xs uppercase text-muted-foreground">
        {kind === "topic" ? "Topics" : "Chapters covered"}
      </Label>

      {kind === "topic" ? (
        <TopicTree items={items} q={q} setQ={setQ} counts={counts} usable={usable} label={label} toggle={toggle} setMany={setMany} allOn={allOn} />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <Button type="button" size="sm" variant={allOn(items.map((i) => i.id)) ? "default" : "outline"}
            onClick={() => { const ids = items.map((i) => i.id); setMany(ids, !allOn(ids)); }}>
            Select all
          </Button>
          {items.map((c) => {
            const on = c.id in counts;
            return (
              <Button key={c.id} type="button" size="sm" variant={on ? "default" : "outline"}
                disabled={!usable(c.id)} onClick={() => toggle(c.id, !on)}>
                {label(c)}
              </Button>
            );
          })}
          {items.length === 0 && <span className="text-sm text-muted-foreground">Add chapters first.</span>}
        </div>
      )}

      {selected.length > 0 && (
        <div className="grid gap-2 border-t pt-3">
          <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-1 text-xs font-medium uppercase text-muted-foreground">
            <span>{kind === "topic" ? "Topic" : "Chapter"} · available</span>
            <span className="w-24 text-right">Questions</span>
          </div>
          <div className="grid divide-y rounded-md border">
            {selected.map((it) => {
              const s = stats.get(it.id)!;
              const k = counts[it.id] ?? 0;
              const over = k > s.n;
              return (
                <div key={it.id} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="break-words font-medium">{it.name}</div>
                    <div className="text-xs text-muted-foreground">
                      available: {s.n} ({s.e} Easy · {s.m} Medium · {s.h} Hard)
                    </div>
                  </div>
                  <Input type="number" inputMode="numeric" min={0} max={s.n} placeholder="0"
                    className={`h-9 w-24 text-right ${over ? "border-destructive" : ""}`}
                    aria-label={`Questions from ${it.name}`}
                    value={k ? k : ""}
                    onChange={(e) => onChange({ ...counts, [it.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
            <span>
              {assigned} of {total} assigned ·{" "}
              {left >= 0 ? <>{left} left</> : <span className="font-medium text-destructive">{-left} over</span>}
            </span>
            <Button type="button" size="sm" variant="outline"
              onClick={() => onChange(spreadEvenly(selected.map((s) => s.id), total, (id) => stats.get(id)?.n ?? 0))}>
              Spread evenly
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TopicTree({ items, q, setQ, counts, usable, label, toggle, setMany, allOn }: {
  items: BucketItem[]; q: string; setQ: (v: string) => void; counts: BucketCounts;
  usable: (id: string) => boolean; label: (it: BucketItem) => string;
  toggle: (id: string, on: boolean) => void; setMany: (ids: string[], on: boolean) => void; allOn: (ids: string[]) => boolean;
}) {
  const needle = q.trim().toLowerCase();
  const shown = items.filter((t) => !needle || t.name.toLowerCase().includes(needle) || t.group?.name.toLowerCase().includes(needle));
  const groups: { id: string; name: string; topics: BucketItem[] }[] = [];
  for (const t of shown) {
    const g = t.group ?? { id: "_", name: "Other" };
    let row = groups.find((x) => x.id === g.id);
    if (!row) groups.push((row = { ...g, topics: [] }));
    row.topics.push(t);
  }
  const allIds = shown.map((t) => t.id);
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search topics" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <Checkbox checked={allOn(allIds)} onCheckedChange={(v) => setMany(allIds, !!v)} aria-label="Select all topics" />
        Select all (subject)
      </label>
      <div className="grid max-h-64 gap-3 overflow-y-auto pr-1">
        {groups.map((g) => {
          const ids = g.topics.map((t) => t.id);
          return (
            <div key={g.id} className="grid gap-1">
              <div className="flex items-center justify-between gap-2 border-b pb-1">
                <span className="text-xs font-semibold uppercase text-muted-foreground">{g.name}</span>
                <label className="flex items-center gap-1.5 text-xs">
                  <Checkbox checked={allOn(ids)} onCheckedChange={(v) => setMany(ids, !!v)} aria-label={`Select all in ${g.name}`} />
                  Select all
                </label>
              </div>
              {g.topics.map((t) => (
                <label key={t.id} className={`flex items-center gap-2 pl-2 text-sm ${usable(t.id) ? "" : "opacity-50"}`}>
                  <Checkbox checked={t.id in counts} disabled={!usable(t.id)} onCheckedChange={(v) => toggle(t.id, !!v)} />
                  {label(t)}
                </label>
              ))}
            </div>
          );
        })}
        {groups.length === 0 && <span className="text-sm text-muted-foreground">No topics match.</span>}
      </div>
    </div>
  );
}

/** Step 4: Easy / Medium / Hard counts, or "Any difficulty". */
export function DifficultyPicker({ mode, counts, total, available, onChange }: {
  mode: "any" | "counts";
  counts: DifficultyCounts;
  total: number;
  /** Questions per level in the selected buckets. */
  available: DifficultyCounts;
  onChange: (mode: "any" | "counts", counts: DifficultyCounts) => void;
}) {
  const sum = LEVELS.reduce((s, l) => s + (counts[l] || 0), 0);
  const left = total - sum;
  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <Label className="text-xs uppercase text-muted-foreground">Difficulty</Label>
      <div className="flex flex-wrap gap-1.5">
        <Button type="button" size="sm" variant={mode === "any" ? "default" : "outline"} onClick={() => onChange("any", counts)}>
          Any difficulty
        </Button>
        <Button type="button" size="sm" variant={mode === "counts" ? "default" : "outline"} onClick={() => onChange("counts", counts)}>
          Set Easy / Medium / Hard counts
        </Button>
      </div>
      {mode === "counts" && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((l) => (
              <div key={l} className="grid gap-1">
                <span className="text-sm">{LEVEL_LABEL[l]} <span className="text-xs text-muted-foreground">({available[l]} available)</span></span>
                <Input type="number" min={0} aria-label={`${LEVEL_LABEL[l]} questions`} value={counts[l] ?? 0}
                  onChange={(e) => onChange("counts", { ...counts, [l]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
              </div>
            ))}
          </div>
          <span className="text-sm">
            {sum} of {total} assigned ·{" "}
            {left >= 0 ? <>{left} left</> : <span className="font-medium text-destructive">{-left} over</span>}
          </span>
        </>
      )}
    </div>
  );
}

/** BTL counts use the same split controls as difficulty. */
export function BtlPicker({ mode, counts, total, available, onChange }: {
  mode: "any" | "counts";
  counts: BtlCounts;
  total: number;
  available: BtlCounts;
  onChange: (mode: "any" | "counts", counts: BtlCounts) => void;
}) {
  const sum = BTL_LEVELS.reduce((s, b) => s + (counts[b] || 0), 0);
  const left = total - sum;
  return (
    <div className="grid min-w-0 gap-3 rounded-lg border p-3">
      <Label className="text-xs uppercase text-muted-foreground">BTL split</Label>
      <div className="flex flex-wrap gap-1.5">
        <Button type="button" size="sm" variant={mode === "any" ? "default" : "outline"} onClick={() => onChange("any", counts)}>Any BTL</Button>
        <Button type="button" size="sm" variant={mode === "counts" ? "default" : "outline"} onClick={() => onChange("counts", counts)}>Set BTL counts</Button>
      </div>
      {mode === "counts" && <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BTL_LEVELS.map((b) => (
            <div key={b} className="grid min-w-0 gap-1">
              <Label htmlFor={`btl-${b}`} className="text-sm">{btlName(b)}</Label>
              <span className="text-xs text-muted-foreground">available: {available[b]}</span>
              <Input id={`btl-${b}`} type="number" inputMode="numeric" min={0} step={1} aria-label={`${btlName(b)} questions`} value={counts[b] || ""}
                onChange={(e) => onChange("counts", { ...counts, [b]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </div>
          ))}
        </div>
        <span className="text-sm">{sum} of {total} assigned · {left >= 0 ? <>{left} left</> : <span className="font-medium text-destructive">{-left} over</span>}</span>
      </>}
    </div>
  );
}
