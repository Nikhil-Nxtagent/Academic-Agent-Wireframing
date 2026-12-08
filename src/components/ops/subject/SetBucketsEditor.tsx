import type { PublicationPool } from "@/lib/ops/published-pool";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, FileText, GripVertical, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, type QuestionItem } from "@/data/mockStore";
import { cn } from "@/lib/utils";
import { QUESTION_TYPES, TYPE_LABEL } from "@/lib/ops/question-rules";
import {
  MAX_GIVES, MAX_SET_BUCKETS, checkSetBuckets, ctxFor, hasRule, layoutSlots, memberClash,
  type BucketRule, type QuestionPin, type SetBucket,
} from "@/lib/ops/set-buckets";
import { DIFFICULTIES, difficultyLabel } from "./question-io";
import { generatePaper, type PaperItem } from "@/lib/ops/generate-paper";
import type { ShuffleMode } from "@/lib/ops/set-rules";

/** One colour per attached bucket, reused by the rows and the position strip. */
const COLORS = [
  "bg-sky-500", "bg-emerald-500", "bg-amber-500", "bg-violet-500", "bg-rose-500",
  "bg-teal-500", "bg-orange-500", "bg-indigo-500", "bg-lime-500", "bg-fuchsia-500",
];
const colorOf = (i: number) => COLORS[i % COLORS.length]!;

/** Buckets mode of a practice set / assessment: attached buckets, gives, rules, pins, position strip and previews. */
export function SetBucketsEditor({
  subjectId, bank, rows, pins, total, eligible, shuffleMode, onChange, locked = false, published, publicationPool,
}: {
  /** The set's shuffle mode, so the sample paper is ordered like a real one. */
  shuffleMode?: ShuffleMode;
  locked?: boolean;
  published?: boolean;
  publicationPool?: PublicationPool;
  subjectId: string;
  bank: "practice" | "assessment";
  rows: SetBucket[];
  pins: QuestionPin[];
  total: number;
  /** Bank questions that pass the set's filters and are published and active. */
  eligible: QuestionItem[];
  onChange: (rows: SetBucket[], pins: QuestionPin[]) => void;
}) {
  const { data } = useStore();
  const library = (data.questionBuckets ?? []).filter((b) => b.subjectId === subjectId && b.bank === bank && b.active !== false);
  const chapters = data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  const topics = data.topics.filter((t) => chapters.some((c) => c.id === t.chapterId));
  const bankAll = data.questions.filter((q) => q.subjectId === subjectId && (q.bank ?? "practice") === bank);

  const [ruleOpen, setRuleOpen] = useState<string | null>(null);
  const [poolFor, setPoolFor] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [sample, setSample] = useState<PaperItem<QuestionItem>[] | null | undefined>(undefined);
  // Same generator as student attempts; no student, so nothing is read from or recorded in the seen history.
  const drawSample = () =>
    setSample(generatePaper({ mode: "buckets", totalQuestions: total, setBuckets: rows, questionPins: pins, shuffleMode, published, publicationPool }, null, { bank, eligible, library }));

  const ctx = useMemo(
    () => ctxFor({ totalQuestions: total, setBuckets: rows, questionPins: pins, published, publicationPool }, library, eligible),
    [total, rows, pins, library, eligible, published, publicationPool],
  );
  const { errors, warnings } = checkSetBuckets(ctx);
  const slots = layoutSlots(rows, pins, total);
  const sum = rows.reduce((n, r) => n + (Number.isFinite(r.gives) ? r.gives : 0), 0);
  const unattached = library.filter((b) => !rows.some((r) => r.bucketId === b.id));
  const indexOf = (bucketId: string | null) => rows.findIndex((r) => r.bucketId === bucketId);

  const setRow = (bucketId: string, patch: Partial<SetBucket>) =>
    !locked && onChange(rows.map((r) => (r.bucketId === bucketId ? { ...r, ...patch } : r)), pins);
  const move = (from: number, to: number) => {
    if (locked || to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row!);
    onChange(next, pins);
  };
  const attach = (bucketId: string) => {
    if (locked) return;
    if (rows.length >= MAX_SET_BUCKETS) return void toast.error(`A set takes at most ${MAX_SET_BUCKETS} buckets`);
    const members = { ...ctx.members, [bucketId]: library.find((b) => b.id === bucketId)?.questionIds ?? [] };
    const clash = memberClash(bucketId, rows, members);
    if (clash) {
      const name = library.find((b) => b.id === bucketId)?.name ?? "This bucket";
      return void toast.error(`Can't attach ${name}`, {
        description: `${clash.count} of its question${clash.count === 1 ? " is" : "s are"} already in ${ctx.nameOf(clash.otherId)}. A question may be in only one bucket of a set.`,
      });
    }
    onChange([...rows, { bucketId, gives: 1 }], pins);
  };
  /** Detach only changes this set; the bucket and its questions stay in the library. */
  const detach = (bucketId: string) =>
    !locked && onChange(rows.filter((r) => r.bucketId !== bucketId), pins.filter((p) => p.bucketId !== bucketId));
  const setPin = (bucketId: string, questionId: string, position: number | null) => {
    if (locked) return;
    const rest = pins.filter((p) => p.questionId !== questionId);
    onChange(rows, position === null ? rest : [...rest, { bucketId, questionId, position }]);
  };

  const poolRow = rows.find((r) => r.bucketId === poolFor);
  const stemOf = (id?: string) => bankAll.find((q) => q.id === id)?.stem ?? "Question";

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Label className="text-xs uppercase text-muted-foreground">Buckets</Label>
        <span className="text-xs text-muted-foreground">{rows.length} of {MAX_SET_BUCKETS} attached</span>
        <div className="ml-auto w-full sm:w-64">
          <Select value="" onValueChange={attach} disabled={locked || unattached.length === 0}>
            <SelectTrigger aria-label="Attach bucket">
              <SelectValue placeholder={library.length === 0 ? "No buckets yet — create one in the Buckets tab" : unattached.length === 0 ? "All buckets attached" : "Attach a bucket…"} />
            </SelectTrigger>
            <SelectContent>
              {unattached.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length > 0 && (
        <ul className="grid gap-2">
          {rows.map((r, i) => {
            const pool = ctx.pools[r.bucketId] ?? [];
            const pinCount = pins.filter((p) => p.bucketId === r.bucketId).length;
            return (
              <li
                key={r.bucketId}
                className={cn("grid gap-2 rounded-md border bg-background p-2", dragFrom === i && "opacity-60")}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragFrom !== null) move(dragFrom, i); setDragFrom(null); }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    draggable={!locked}
                    aria-label={`Drag to reorder ${ctx.nameOf(r.bucketId)}`}
                    className="cursor-grab text-muted-foreground"
                    onDragStart={() => setDragFrom(i)}
                    onDragEnd={() => setDragFrom(null)}
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <span className={cn("h-3 w-3 shrink-0 rounded-full", colorOf(i))} />
                  <div className="min-w-[120px] flex-1">
                    <div className="text-sm font-medium">{ctx.nameOf(r.bucketId)}</div>
                    <div className="text-xs text-muted-foreground">
                      Pool: {pool.length}{hasRule(r.rule) ? " · extra rule" : ""}{pinCount ? ` · ${pinCount} pinned` : ""}
                    </div>
                  </div>
                  <label className="grid gap-0.5 text-[11px] uppercase text-muted-foreground">
                    Gives
                    <Input
                      disabled={locked} type="number" min={1} max={MAX_GIVES} className="h-8 w-20" aria-label={`Gives from ${ctx.nameOf(r.bucketId)}`}
                      value={Number.isFinite(r.gives) && r.gives > 0 ? r.gives : ""}
                      onChange={(e) => setRow(r.bucketId, { gives: Math.floor(Number(e.target.value)) || 0 })}
                    />
                  </label>
                  <label className="grid gap-0.5 text-[11px] uppercase text-muted-foreground">
                    Pin at position
                    <Input
                      disabled={locked} type="number" min={1} max={Math.max(total, 1)} className="h-8 w-24" placeholder="—" aria-label={`Pin ${ctx.nameOf(r.bucketId)} at position`}
                      value={r.pinnedPosition ?? ""}
                      onChange={(e) => {
                        const n = Math.floor(Number(e.target.value));
                        setRow(r.bucketId, { pinnedPosition: e.target.value === "" || !n ? undefined : n });
                      }}
                    />
                  </label>
                  <div className="flex items-center gap-0.5">
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Move up" disabled={locked || i === 0} onClick={() => move(i, i - 1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Move down" disabled={locked || i === rows.length - 1} onClick={() => move(i, i + 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pl-6">
                  <Button type="button" size="sm" variant={hasRule(r.rule) ? "secondary" : "outline"} className="h-7 gap-1 text-xs"
                    disabled={locked} onClick={() => setRuleOpen(ruleOpen === r.bucketId ? null : r.bucketId)}>
                    <SlidersHorizontal className="h-3 w-3" /> Extra rule
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setPoolFor(r.bucketId)}>
                    <Eye className="h-3 w-3" /> Preview pool
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 text-xs" disabled={locked} onClick={() => detach(r.bucketId)}>
                    <X className="h-3 w-3" /> Remove
                  </Button>
                </div>
                {ruleOpen === r.bucketId && (
                  <RuleEditor
                    rule={r.rule ?? {}}
                    chapters={chapters}
                    topics={topics}
                    onChange={(rule) => setRow(r.bucketId, { rule: hasRule(rule) ? rule : undefined })}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <span className={cn("text-sm font-medium", sum === total ? "text-emerald-700" : "text-destructive")} aria-live="polite">
          Sum {sum} / Total {total}
        </span>
        <Button type="button" size="sm" variant="outline" className="ml-auto gap-1.5" disabled={rows.length === 0}
          onClick={drawSample}>
          <FileText className="h-3.5 w-3.5" /> Preview sample paper
        </Button>
      </div>

      {total > 0 && rows.length > 0 && (
        <div className="grid gap-1.5">
          <Label className="text-xs uppercase text-muted-foreground">Positions</Label>
          <div className="flex flex-wrap gap-1">
            {slots.map((s, i) => {
              const bi = indexOf(s.bucketId);
              const name = s.bucketId ? ctx.nameOf(s.bucketId) : "Not assigned";
              return (
                <div
                  key={i}
                  title={`${i + 1} · ${name}${s.kind === "pin" ? ` · pinned: ${stemOf(s.questionId)}` : s.kind === "block" ? " · pinned bucket" : ""}`}
                  className={cn(
                    "grid h-10 w-9 place-items-center rounded text-[10px] font-semibold leading-none",
                    bi >= 0 ? `${colorOf(bi)} text-white` : "border border-dashed text-muted-foreground",
                  )}
                >
                  <span>{i + 1}</span>
                  {s.kind === "pin" && <span className="text-[8px]">PIN</span>}
                  {s.kind === "block" && <span className="text-[8px]">BLOCK</span>}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {rows.map((r, i) => (
              <span key={r.bucketId} className="inline-flex items-center gap-1">
                <span className={cn("h-2.5 w-2.5 rounded-full", colorOf(i))} /> {ctx.nameOf(r.bucketId)}
              </span>
            ))}
          </div>
        </div>
      )}

      {rows.length > 0 && errors.length > 0 && (
        <ul role="alert" className="grid gap-1 text-sm text-destructive">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className="grid gap-1 text-sm text-amber-700">
          {warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      {/* Preview pool: what the bucket can give, what the filters dropped, and question pins. */}
      <Dialog open={!!poolRow} onOpenChange={(o) => !o && setPoolFor(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {poolRow && (() => {
            const pool = ctx.pools[poolRow.bucketId] ?? [];
            const memberIds = new Set(ctx.members[poolRow.bucketId] ?? []);
            const poolIds = new Set(pool.map((q) => q.id));
            const dropped = bankAll.filter((q) => memberIds.has(q.id) && !poolIds.has(q.id));
            const why = (q: QuestionItem) =>
              q.active === false ? "Deactivated" : !q.published ? "Draft" : "Left out by this set's filters";
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{ctx.nameOf(poolRow.bucketId)} — pool of {pool.length}</DialogTitle>
                  <DialogDescription>
                    Gives {poolRow.gives || 0} per paper. {locked ? "Unpublish to change" : "Type a position to pin a question there in every paper."}
                  </DialogDescription>
                </DialogHeader>
                <ul className="grid gap-1.5">
                  {pool.map((q) => {
                    const pin = pins.find((p) => p.questionId === q.id);
                    return (
                      <li key={q.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                        <div className="min-w-[160px] flex-1">
                          <div>{q.stem}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Badge variant="secondary">{TYPE_LABEL[q.type] ?? q.type}</Badge>
                            <Badge variant="secondary">{difficultyLabel(q.difficulty)}</Badge>
                            {!memberIds.has(q.id) && <Badge variant="outline">From extra rule</Badge>}
                            {pin && <Badge>Pinned at {pin.position}</Badge>}
                          </div>
                        </div>
                        <label className="grid gap-0.5 text-[11px] uppercase text-muted-foreground">
                          Pin at position
                          <Input
                            disabled={locked} type="number" min={1} max={Math.max(total, 1)} className="h-8 w-24" placeholder="—" aria-label={`Pin at position: ${q.stem}`}
                            value={pin?.position ?? ""}
                            onChange={(e) => {
                              const n = Math.floor(Number(e.target.value));
                              setPin(poolRow.bucketId, q.id, e.target.value === "" || !n ? null : n);
                            }}
                          />
                        </label>
                      </li>
                    );
                  })}
                  {pool.length === 0 && <li className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">No questions in this pool.</li>}
                </ul>
                {dropped.length > 0 && (
                  <div className="grid gap-1.5">
                    <Label className="text-xs uppercase text-muted-foreground">In the bucket but not in the pool ({dropped.length})</Label>
                    <ul className="grid gap-1">
                      {dropped.map((q) => (
                        <li key={q.id} className="flex flex-wrap items-center gap-2 rounded-md border border-dashed p-2 text-sm text-muted-foreground">
                          <span className="min-w-[160px] flex-1">{q.stem}</span>
                          <Badge variant="outline">{why(q)}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Sample paper: drawn here only, never recorded as an attempt. */}
      <Dialog open={sample !== undefined} onOpenChange={(o) => !o && setSample(undefined)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Sample paper</DialogTitle>
            <DialogDescription>One possible paper. It is only a preview and is not recorded.</DialogDescription>
          </DialogHeader>
          {sample ? (
            <ol className="grid gap-1.5">
              {sample.map(({ question: q, bucketId, isPinned }, i) => {
                const s = { bucketId, kind: isPinned ? "pin" : "flow" };
                const bi = indexOf(bucketId);
                return (
                  <li key={q.id} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded text-[11px] font-semibold text-white", bi >= 0 ? colorOf(bi) : "bg-muted")}>{i + 1}</span>
                    <span className="min-w-[160px] flex-1">{q.stem}</span>
                    <Badge variant="outline">{s?.bucketId ? ctx.nameOf(s.bucketId) : ""}</Badge>
                    {s?.kind === "pin" && <Badge>PIN</Badge>}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p role="alert" className="text-sm text-destructive">
              A paper can't be built yet. {errors[0] ?? "Check the buckets above."}
            </p>
          )}
          {sample && (
            <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={drawSample}>
              Draw another
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RuleEditor({
  rule, chapters, topics, onChange,
}: {
  rule: BucketRule;
  chapters: { id: string; name: string }[];
  topics: { id: string; name: string; chapterId: string }[];
  onChange: (r: BucketRule) => void;
}) {
  const pick = (
    label: string, value: string | undefined, options: { value: string; label: string }[], set: (v: string | undefined) => void,
  ) => (
    <label className="grid gap-0.5 text-[11px] uppercase text-muted-foreground">
      {label}
      <Select value={value ?? "any"} onValueChange={(v) => set(v === "any" ? undefined : v)}>
        <SelectTrigger className="h-8" aria-label={`Rule ${label}`}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="any">Any</SelectItem>
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );
  return (
    <div className="grid gap-2 rounded-md bg-muted/40 p-2 pl-6">
      <p className="text-xs text-muted-foreground">Bank questions matching every choice here join this bucket's pool.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {pick("Chapter", rule.chapterId, chapters.map((c) => ({ value: c.id, label: c.name })), (v) => onChange({ ...rule, chapterId: v, topicId: undefined }))}
        {pick("Topic", rule.topicId, topics.filter((t) => !rule.chapterId || t.chapterId === rule.chapterId).map((t) => ({ value: t.id, label: t.name })), (v) => onChange({ ...rule, topicId: v }))}
        {pick("Difficulty", rule.difficulty, DIFFICULTIES.map((d) => ({ value: d, label: difficultyLabel(d) })), (v) => onChange({ ...rule, difficulty: v as BucketRule["difficulty"] }))}
        {pick("Response type", rule.type, QUESTION_TYPES.map((t) => ({ value: t as string, label: TYPE_LABEL[t] })), (v) => onChange({ ...rule, type: v }))}
      </div>
    </div>
  );
}
