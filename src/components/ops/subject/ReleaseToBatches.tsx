import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { emptyRelease, formatReleaseTime, localReleaseTime, releaseErrors, resolveRelease, type ItemRelease, type ItemType } from "@/lib/ops/releases";

export function ReleaseToBatches({ batches, rows, type, itemId = "", timeZone, requireContentOpen, onContentChange, onChange }: {
  batches: { id: string; name: string }[]; rows: ItemRelease[]; type: ItemType; itemId?: string; timeZone: string;
  requireContentOpen: boolean; onContentChange: (value: boolean) => void; onChange: (rows: ItemRelease[]) => void;
}) {
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const rowFor = (id: string) => rows.find((r) => r.batchId === id) ?? emptyRelease(id, type, itemId);
  const update = (id: string, patch: Partial<ItemRelease>) => onChange([...rows.filter((r) => r.batchId !== id), { ...rowFor(id), ...patch }]);
  return <section className="grid min-w-0 gap-3 border-t pt-4" aria-label="Release to batches">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="text-sm font-semibold">Release to batches</h3><span className="text-xs text-muted-foreground">{timeZone}</span></div>
    <label className="flex items-start gap-2 text-sm"><Checkbox checked={requireContentOpen} onCheckedChange={(v) => onContentChange(v === true)} /><span>Open only when its topics/chapters are open for the batch</span></label>
    {batches.length === 0 && <p className="text-sm text-muted-foreground">No batch is enrolled in this subject.</p>}
    {batches.map((batch) => {
      const row = rowFor(batch.id);
      const errors = releaseErrors([row], type, timeZone);
      return <div key={batch.id} className="grid min-w-0 gap-3 border-b pb-3" aria-label={`Release ${batch.name}`}>
        <div className="flex items-center justify-between gap-2"><span className="min-w-0 break-words text-sm font-medium">{batch.name}</span><div className="flex shrink-0 items-center gap-2"><Label htmlFor={`release-${type}-${batch.id}`}>Release</Label><Switch id={`release-${type}-${batch.id}`} aria-label={`Release ${batch.name}`} checked={row.released} onCheckedChange={(v) => update(batch.id, { released: v })} /><Button type="button" variant="ghost" size="icon" aria-label={`Copy times from ${batch.name}`} title="Copy to batches" onClick={() => { setCopyFrom(batch.id); setTargets([]); }}><Copy className="h-4 w-4" /></Button></div></div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">Opens at<Input className="min-w-0 w-full" type="datetime-local" aria-label={`Opens at ${batch.name}`} value={localReleaseTime(row.opensAt, timeZone)} onChange={(e) => update(batch.id, { opensAt: e.target.value })} /></label>
          <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">Closes at{type === "practice" ? " (optional)" : ""}<Input className="min-w-0 w-full" type="datetime-local" aria-label={`Closes at ${batch.name}`} value={localReleaseTime(row.closesAt, timeZone)} onChange={(e) => update(batch.id, { closesAt: e.target.value })} /></label>
          {type === "assessment" && <><label className="flex items-center gap-2 text-sm"><Switch checked={row.allowLate} aria-label={`Allow late ${batch.name}`} onCheckedChange={(v) => update(batch.id, { allowLate: v })} />Allow late</label>{row.allowLate && <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">Late until<Input className="min-w-0 w-full" type="datetime-local" aria-label={`Late until ${batch.name}`} value={localReleaseTime(row.lateUntil, timeZone)} onChange={(e) => update(batch.id, { lateUntil: e.target.value })} /></label>}</>}
        </div>
        {errors.length > 0 && <ul className="text-xs text-destructive" role="alert">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      </div>;
    })}
    {copyFrom && <div className="grid gap-2 border-t pt-3"><h4 className="text-sm font-medium">Copy to batches</h4>{batches.filter((b) => b.id !== copyFrom).map((b) => <label key={b.id} className="flex items-center gap-2 text-sm"><Checkbox checked={targets.includes(b.id)} onCheckedChange={(v) => setTargets(v ? [...targets, b.id] : targets.filter((id) => id !== b.id))} />{b.name}</label>)}<div className="flex gap-2"><Button type="button" size="sm" disabled={!targets.length} onClick={() => { const source = rowFor(copyFrom); onChange(batches.map((b) => targets.includes(b.id) ? { ...rowFor(b.id), opensAt: source.opensAt, closesAt: source.closesAt, allowLate: source.allowLate, lateUntil: source.lateUntil } : rowFor(b.id))); setCopyFrom(null); }}>Apply times</Button><Button type="button" variant="ghost" size="sm" onClick={() => setCopyFrom(null)}>Cancel</Button></div></div>}
  </section>;
}

export function ReleaseSummary({ rows, batches, ready, timeZone }: { rows: ItemRelease[]; batches: { id: string; name: string }[]; ready: boolean; timeZone: string }) {
  const parts = batches.map((b) => {
    const row = rows.find((r) => r.batchId === b.id);
    if (!row?.released || !ready) return null;
    const w = resolveRelease({ published: ready, releases: [row] }, [b.id], Date.now(), timeZone);
    if (w.state === "scheduled") return `Scheduled for ${b.name} (${formatReleaseTime(row.opensAt, timeZone)})`;
    if (w.state === "late") return `Late window for ${b.name} (until ${formatReleaseTime(row.lateUntil, timeZone)})`;
    if (w.state === "closed") return `Closed for ${b.name}`;
    return `Live for ${b.name}`;
  }).filter(Boolean);
  const hidden = batches.filter((b) => !ready || !rows.some((r) => r.batchId === b.id && r.released)).map((b) => b.name);
  if (hidden.length) parts.push(`Not released: ${hidden.join(", ")}`);
  return <p className="w-full break-words text-xs text-muted-foreground">{parts.join(" · ")}</p>;
}