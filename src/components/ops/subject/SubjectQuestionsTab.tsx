import { assessmentForQuestion, usedByMessage } from "@/lib/ops/edit-locks";
import { useMemo, useState } from "react";
import {
  ChevronsUpDown, Copy, Download, Filter, FolderPlus, Image as ImageIcon, Paperclip, Pencil, Plus, RefreshCw, Trash2, Upload, Volume2, X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { SectionCard } from "@/components/admin/common";
import {
  useStore, type QuestionBloomLevel, type QuestionBucket, type QuestionItem, type QuestionMedia as QuestionMediaType,
} from "@/data/mockStore";
import {
  QUESTION_BLOOM_KEYS, DIFFICULTIES, btlLabel, difficultyLabel, isSpoken, downloadFile, questionsToCsv,
} from "./question-io";
import { QuestionEditorDialog, emptyQuestionDraft, type QuestionDraft } from "./QuestionEditor";
import { QuestionExcelImport, newQuestionId } from "./QuestionExcelImport";
import { Pagination, usePagination } from "@/components/ops/ops-ui";
import { QuestionMedia } from "@/components/academic/practice/question-media";
import { ttsStatusOf } from "@/lib/ops/tts";
import { QUESTION_TYPES, TYPE_LABEL, hasReadAloud, isUsable, levelsOf } from "@/lib/ops/question-rules";
import { downloadExcelTemplate } from "@/lib/ops/question-excel";
import { setsUsing } from "@/lib/ops/set-buckets";
import { AudioRow, useOpsPerm } from "./TtsPanel";
import { generateTts, isTtsInFlight, type TtsReason } from "./tts-jobs";

type Preview = { title: string; media?: QuestionMediaType; image?: string };

export function SubjectQuestionsTab({
  subjectId,
  bank = "practice",
}: {
  subjectId: string;
  bank?: NonNullable<QuestionItem["bank"]>;
}) {
  const {
    data, saveQuestion, deleteQuestion, deleteQuestions, setQuestionsPublished, updateQuestionTts,
    addQuestions, addQuestionBucket, deleteQuestionBucket, addToQuestionBucket, removeFromQuestionBucket,
  } = useStore();
  const { guardEdit } = useOpsPerm();
  const audioOn = bank === "assessment";
  /** Generates audio for questions without it, skipping those already running. */
  const runAudio = (qs: QuestionItem[], reason?: (q: QuestionItem) => TtsReason | undefined) => {
    if (!guardEdit()) return;
    const todo = qs.filter((q) => ttsStatusOf(q) !== "ready" && !isTtsInFlight(q.id));
    if (todo.length === 0) return toast.info("No questions need audio");
    todo.forEach((q) => generateTts(q, updateQuestionTts, reason?.(q) ?? (ttsStatusOf(q) === "failed" ? "failed" : undefined)));
    toast.success(`Generating audio for ${todo.length} question${todo.length === 1 ? "" : "s"}`);
  };

  const chapters = data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  const chapterIds = new Set(chapters.map((c) => c.id));
  const topics = data.topics.filter((t) => chapterIds.has(t.chapterId));
  // Deactivated ("deleted") questions never show; drafts show but are not counted.
  const questions = data.questions.filter(
    (q) => q.subjectId === subjectId && (q.bank ?? "practice") === bank && q.active !== false,
  );
  const usable = questions.filter(isUsable);
  const buckets = (data.questionBuckets ?? []).filter((b) => b.subjectId === subjectId && b.bank === bank && b.active !== false);
  const bucketsOf = (id: string) => buckets.filter((b) => b.questionIds.includes(id));

  const [draft, setDraft] = useState<QuestionDraft | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [fChapters, setFChapters] = useState<string[]>([]);
  const [fTopics, setFTopics] = useState<string[]>([]);
  const [fBtl, setFBtl] = useState<string[]>([]);
  const [fBuckets, setFBuckets] = useState<string[]>([]);
  const [fDiff, setFDiff] = useState("all");
  const [fStatus, setFStatus] = useState("all");
  const [fType, setFType] = useState("all");
  const [fAudio, setFAudio] = useState("all");
  const [importing, setImporting] = useState(false);
  const [bucketing, setBucketing] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  const filtered = useMemo(
    () =>
      questions.filter((q) => {
        if (search && !q.stem.toLowerCase().includes(search.toLowerCase())) return false;
        if (fChapters.length && !fChapters.includes(q.chapterId ?? "")) return false;
        if (fTopics.length && !fTopics.includes(q.topicId ?? "")) return false;
        if (fBtl.length && !levelsOf(q).some((b) => fBtl.includes(b))) return false;
        if (fBuckets.length && !buckets.some((b) => fBuckets.includes(b.id) && b.questionIds.includes(q.id))) return false;
        if (fDiff !== "all" && q.difficulty !== fDiff) return false;
        if (fStatus === "published" && !q.published) return false;
        if (fStatus === "draft" && q.published) return false;
        if (fType === "viva" ? !q.viva : fType !== "all" && (q.type !== fType || !!q.viva)) return false;
        if (audioOn && fAudio !== "all" && ttsStatusOf(q) !== fAudio) return false;
        return true;
      }),
    [questions, buckets, search, fChapters, fTopics, fBtl, fBuckets, fDiff, fStatus, fType, fAudio, audioOn],
  );

  // Practice bank groups by topic, assessment bank by chapter.
  const groups = useMemo(() => {
    const keyOf = (q: QuestionItem) => (bank === "assessment" ? q.chapterId : q.topicId) ?? "__none";
    const order = bank === "assessment" ? chapters.map((c) => c.id) : topics.map((t) => t.id);
    const map = new Map<string, QuestionItem[]>();
    for (const q of filtered) {
      const k = keyOf(q);
      map.set(k, [...(map.get(k) ?? []), q]);
    }
    const rank = (k: string) => (k === "__none" ? Infinity : order.indexOf(k));
    return [...map.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([key, items]) => ({ key, items }));
  }, [filtered, bank, chapters, topics]);

  const pg = usePagination(groups, 10);

  const topicName = (id?: string) => topics.find((t) => t.id === id)?.name;
  const chapterName = (id?: string) => chapters.find((c) => c.id === id)?.name;

  const groupTitle = (key: string) =>
    key === "__none"
      ? bank === "assessment" ? "No chapter" : "No topic"
      : bank === "assessment"
        ? chapterName(key) ?? "Chapter"
        : `${topicName(key) ?? "Topic"}${(() => { const t = topics.find((x) => x.id === key); const c = t && chapterName(t.chapterId); return c ? ` · ${c}` : ""; })()}`;

  // A question tagged with several BTL levels counts at each of them.
  const bloomCount = (b: QuestionBloomLevel) => usable.filter((q) => levelsOf(q).includes(b)).length;

  const label = bank === "assessment" ? "Assessment question bank" : "Practice question bank";
  const allShown = filtered.length > 0 && filtered.every((q) => selected.includes(q.id));

  /** Clone into the same bank; the copy starts with no audio and gets its own. */
  const clone = (q: QuestionItem) => {
    const copy: QuestionItem = {
      ...q, id: newQuestionId(), bank, stem: `${q.stem} (copy)`, options: [...q.options],
      ttsUrl: "", ttsStatus: "not_generated", ttsError: undefined, ttsVersion: 0,
    };
    if (!addQuestions([copy], `Cloned: ${q.stem}`)) return;
    if (q.ttsUrl || hasReadAloud(copy)) generateTts(copy, updateQuestionTts);
    toast.success("Question cloned");
  };

  return (
    <div className="grid gap-4">
      <SectionCard
        title={label}
        icon={<Filter className="h-4 w-4" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void downloadExcelTemplate()}>
              Template
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setImporting(true)}>
              <Upload className="h-3.5 w-3.5" /> Import
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => downloadFile(`${bank}-questions-${subjectId}.csv`, questionsToCsv(questions, topics, chapters))}
            >
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setDraft(emptyQuestionDraft(subjectId, bank))}>
              <Plus className="h-3.5 w-3.5" /> New question
            </Button>
          </div>
        }
      >
        <div className="grid gap-3">
          <p className="text-xs text-muted-foreground">
            {bank === "assessment"
              ? "These questions are used only by assessments for this subject."
              : "These questions are used only by practice sets for this subject."}
            {" "}Only published questions are used and counted.
          </p>

          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Search questions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-64"
            />
            <MultiFilter label="Chapters" value={fChapters}
              onChange={(v) => { setFChapters(v); setFTopics((t) => t.filter((id) => !v.length || v.includes(topics.find((x) => x.id === id)?.chapterId ?? ""))); }}
              options={chapters.map((c) => ({ value: c.id, label: c.name }))} />
            <MultiFilter label="Topics" value={fTopics} onChange={setFTopics}
              options={topics.filter((t) => !fChapters.length || fChapters.includes(t.chapterId)).map((t) => ({ value: t.id, label: t.name }))} />
            <MultiFilter label="BTL levels" value={fBtl} onChange={setFBtl}
              options={QUESTION_BLOOM_KEYS.map((b) => ({ value: b, label: `${btlLabel(b)} · ${b}` }))} />
            <FilterSelect value={fDiff} onChange={setFDiff} placeholder="All difficulty"
              options={DIFFICULTIES.map((d) => ({ value: d, label: difficultyLabel(d) }))} />
            <FilterSelect value={fStatus} onChange={setFStatus} placeholder="All statuses"
              options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
            <FilterSelect value={fType} onChange={setFType} placeholder="All types"
              options={[...QUESTION_TYPES.map((t) => ({ value: t as string, label: TYPE_LABEL[t] })), { value: "viva", label: "Viva voce" }]} />
            {buckets.length > 0 && (
              <MultiFilter label="Buckets" value={fBuckets} onChange={setFBuckets}
                options={buckets.map((b) => ({ value: b.id, label: b.name }))} />
            )}
            {audioOn && (
              <FilterSelect value={fAudio} onChange={setFAudio} placeholder="Audio: All"
                options={[
                  { value: "not_generated", label: "Audio: Not generated" },
                  { value: "failed", label: "Audio: Failed" },
                  { value: "ready", label: "Audio: Ready" },
                ]} />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{filtered.length} of {questions.length} questions · {usable.length} published</span>
            {QUESTION_BLOOM_KEYS.map((b) => (
              <Badge key={b} variant="secondary" title={b} className="capitalize">{btlLabel(b)}: {bloomCount(b)}</Badge>
            ))}
          </div>

          {buckets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>Buckets:</span>
              {buckets.map((b) => (
                <Badge key={b.id} variant="outline" className="gap-1">
                  {b.name} · {b.questionIds.filter((id) => usable.some((q) => q.id === id)).length}
                  <button type="button" aria-label={`Delete bucket ${b.name}`}
                    onClick={() => {
                      const live = setsUsing<{ title: string; published?: boolean; mode?: string }>(b.id, bank === "assessment" ? data.opsAssessments : data.opsPracticeSets).find((s) => s.published);
                      if (live) return void toast.error(`${b.name} is used by the published ${bank === "assessment" ? "assessment" : "practice set"} “${live.title}”`);
                      deleteQuestionBucket(b.id); setFBuckets((f) => f.filter((x) => x !== b.id)); toast.success(`Bucket ${b.name} removed — its questions stay in the bank`); }}>
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-2 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={allShown}
                aria-label="Select all shown"
                onCheckedChange={(v) => setSelected(v ? filtered.map((q) => q.id) : [])}
              />
              <span>{selected.length > 0 ? `${selected.length} selected` : "Select all shown"}</span>
            </label>
            {selected.length > 0 && (
              <>
                <Button size="sm" variant="outline" onClick={() => { if (setQuestionsPublished(selected, true)) setSelected([]); }}>Publish</Button>
                <Button size="sm" variant="outline" onClick={() => { if (setQuestionsPublished(selected, false)) setSelected([]); }}>Move to draft</Button>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setBucketing(true)}>
                  <FolderPlus className="h-3.5 w-3.5" /> Add to bucket
                </Button>
                <Button size="sm" variant="destructive" onClick={() => { if (deleteQuestions(selected)) setSelected([]); }}>Delete</Button>
                {audioOn && (
                  <Button size="sm" variant="outline" className="gap-1.5"
                    disabled={selected.length === 0}
                    onClick={() => { runAudio(questions.filter((q) => selected.includes(q.id)), () => "manual"); setSelected([]); }}>
                    <Volume2 className="h-3.5 w-3.5" /> Generate / Regenerate selected
                  </Button>
                )}
              </>
            )}
          </div>

          <div className="grid gap-2">
            {pg.pageItems.map((g) => {
              // Headers count published questions only.
              const live = g.items.filter(isUsable);
              const drafts = g.items.length - live.length;
              const spokenQs = live.filter(isSpoken);
              const ready = spokenQs.filter((q) => q.ttsStatus === "ready" || (!q.ttsStatus && !!q.ttsUrl)).length;
              // Group header counts all published questions in the chapter, not just filtered ones.
              const vivaQs = usable.filter((q) => (q.chapterId ?? "__none") === g.key);
              const vivaReady = vivaQs.filter((q) => ttsStatusOf(q) === "ready").length;
              const diff = (d: QuestionItem["difficulty"]) => live.filter((q) => q.difficulty === d).length;
              return (
              <div key={g.key} className="grid gap-2">
                <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 px-3 py-2">
                  <span className="text-sm font-semibold">{groupTitle(g.key)}</span>
                  <Badge variant="outline">{live.length} question{live.length === 1 ? "" : "s"}</Badge>
                  {drafts > 0 && <Badge variant="outline" className="text-muted-foreground">{drafts} draft{drafts === 1 ? "" : "s"} not counted</Badge>}
                  {DIFFICULTIES.map((d) => (
                    <Badge key={d} variant="secondary">{difficultyLabel(d)}: {diff(d)}</Badge>
                  ))}
                  <Badge variant="secondary">Spoken: {spokenQs.length}</Badge>
                  {audioOn ? (
                    <>
                      <Badge variant="secondary">Audio ready {vivaReady} / {vivaQs.length}</Badge>
                      {g.key !== "__none" && vivaQs.length > 0 && (
                        <div className="ml-auto flex gap-1.5">
                          <Button size="sm" variant="outline" className="h-7 gap-1 text-xs"
                            disabled={vivaQs.every((q) => ttsStatusOf(q) === "ready")}
                            onClick={() => runAudio(vivaQs)}>
                            <Volume2 className="h-3 w-3" /> Generate missing audio
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 gap-1 text-xs"
                            disabled={!vivaQs.some((q) => ttsStatusOf(q) === "failed")}
                            onClick={() => runAudio(vivaQs.filter((q) => ttsStatusOf(q) === "failed"), () => "failed")}>
                            <RefreshCw className="h-3 w-3" /> Regenerate failed
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <Badge variant="secondary">Audio ready {ready} / {spokenQs.length}</Badge>
                  )}
                </div>
            {g.items.map((q) => (
              <Card key={q.id} className="flex flex-wrap items-start gap-3 p-3">
                <Checkbox
                  className="mt-1"
                  checked={selected.includes(q.id)}
                  aria-label="Select question"
                  onCheckedChange={(v) =>
                    setSelected((s) => (v ? [...s, q.id] : s.filter((x) => x !== q.id)))
                  }
                />
                <div className="min-w-[200px] flex-1">
                  <div className="text-sm font-medium">{q.stem}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge className={q.published ? "bg-emerald-500/15 text-emerald-700" : "bg-muted text-muted-foreground"}>
                      {q.published ? "Published" : "Draft"}
                    </Badge>
                    <Badge variant="secondary">{TYPE_LABEL[q.type] ?? q.type}</Badge>
                    {q.viva && (
                      <Badge className="bg-violet-500/15 text-violet-700">Viva voce</Badge>
                    )}
                    {levelsOf(q).map((b) => (
                      <Badge key={b} variant="secondary" title={b}>{btlLabel(b)}</Badge>
                    ))}
                    <Badge variant="secondary">{difficultyLabel(q.difficulty)}</Badge>
                    <Badge variant="secondary">{q.marks} mark{q.marks === 1 ? "" : "s"}</Badge>
                    {q.chapterId && <Badge variant="outline">{chapterName(q.chapterId)}</Badge>}
                    {q.topicId && <Badge variant="outline">{topicName(q.topicId)}</Badge>}
                    {bucketsOf(q.id).map((b) => (
                      <Badge key={b.id} className="gap-1 bg-sky-500/15 text-sky-700">
                        {b.name}
                        <button type="button" aria-label={`Remove from bucket ${b.name}`} onClick={() => removeFromQuestionBucket(b.id, q.id)}>
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  {(q.media?.url || q.optionMedia?.some(Boolean)) && (
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {q.media?.url && (
                        <button type="button" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                          onClick={() => setPreview({ title: "Question media", media: q.media! })}>
                          <Paperclip className="h-3 w-3" /> Media ({q.media.kind})
                        </button>
                      )}
                      {q.optionMedia?.map((url, i) =>
                        url ? (
                          <button key={i} type="button" className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                            onClick={() => setPreview({ title: `Option ${String.fromCharCode(65 + i)} picture`, image: url })}>
                            <ImageIcon className="h-3 w-3" /> Option {String.fromCharCode(65 + i)} picture
                          </button>
                        ) : null,
                      )}
                    </div>
                  )}
                  {(() => { const used = assessmentForQuestion(q.id, data); return used ? <p className="mt-2 text-xs text-muted-foreground">{usedByMessage(used)}</p> : null; })()}
                  {q.active !== false && (
                    <div className="mt-2">
                      <AudioRow q={q} hideStem onRegen={() => guardEdit() && generateTts(q, updateQuestionTts, "manual")} />
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Switch
                    checked={q.published}
                    disabled={!!assessmentForQuestion(q.id, data)}
                    aria-label="Published"
                    onCheckedChange={(v) => saveQuestion({ ...q, published: v })}
                  />
                  <Button variant="ghost" size="icon" aria-label="Clone" title="Clone" onClick={() => clone(q)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setDraft({ ...q, options: [...q.options] })}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete" disabled={!!assessmentForQuestion(q.id, data)} title={assessmentForQuestion(q.id, data) ? usedByMessage(assessmentForQuestion(q.id, data) ?? { title: "" }) : "Delete (deactivate)"}
                    onClick={() => { if (!deleteQuestion(q.id)) return; setSelected((s) => s.filter((x) => x !== q.id)); toast.success("Question deactivated"); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
              </div>
              );
            })}
            {filtered.length === 0 && (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No questions match. Add one, or import an Excel file.
              </p>
            )}
            <Pagination {...pg} onPageChange={pg.setPage} label="groups" />
          </div>
        </div>
      </SectionCard>

      {draft && (
        <QuestionEditorDialog
          key={draft.id ?? "new"}
          open
          onOpenChange={(o) => !o && setDraft(null)}
          initial={draft}
          chapters={chapters}
          topics={topics}
          enforceBankRules
          onSave={(q) => {
            if (!saveQuestion({ ...q, subjectId, bank })) return false;
            setDraft(null);
            toast.success(q.id ? "Question updated" : "Question added");
          }}
        />
      )}

      {importing && (
        <QuestionExcelImport
          subjectId={subjectId}
          bank={bank}
          chapters={chapters}
          topics={topics}
          buckets={buckets}
          onClose={() => setImporting(false)}
        />
      )}

      {bucketing && (
        <AddToBucketDialog
          count={selected.length}
          buckets={buckets}
          onClose={() => setBucketing(false)}
          onAdd={(bucketId, newName) => {
            let id = bucketId;
            let name = buckets.find((b) => b.id === bucketId)?.name ?? newName;
            if (!id) {
              id = `qbk_${crypto.randomUUID().slice(0, 8)}`;
              name = newName;
              addQuestionBucket({ id, subjectId, bank, name: newName, questionIds: [] });
            }
            if (!addToQuestionBucket(id, selected)) return;
            toast.success(`Added ${selected.length} question${selected.length === 1 ? "" : "s"} to ${name}`);
            setSelected([]);
            setBucketing(false);
          }}
        />
      )}

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>{preview?.title}</DialogTitle></DialogHeader>
          {preview?.media && <QuestionMedia media={preview.media} />}
          {preview?.image && <img src={preview.image} alt={preview.title} className="max-h-[60vh] w-full rounded border object-contain" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Bulk "Add to bucket": pick an existing named bucket or create one. */
function AddToBucketDialog({
  count, buckets, onClose, onAdd,
}: {
  count: number;
  buckets: QuestionBucket[];
  onClose: () => void;
  onAdd: (bucketId: string, newName: string) => void;
}) {
  const [bucketId, setBucketId] = useState(buckets[0]?.id ?? "new");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const submit = () => {
    if (bucketId !== "new") return onAdd(bucketId, "");
    const clean = name.trim();
    if (!clean) return setError("Give the bucket a name");
    if (buckets.some((b) => b.name.toLowerCase() === clean.toLowerCase())) return setError("A bucket with this name already exists");
    onAdd("", clean);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add {count} question{count === 1 ? "" : "s"} to a bucket</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs uppercase text-muted-foreground">Bucket</Label>
            <Select value={bucketId} onValueChange={(v) => { setBucketId(v); setError(""); }}>
              <SelectTrigger aria-label="Bucket"><SelectValue /></SelectTrigger>
              <SelectContent>
                {buckets.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                <SelectItem value="new">New bucket…</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {bucketId === "new" && (
            <div className="grid gap-1.5">
              <Label className="text-xs uppercase text-muted-foreground">Bucket name</Label>
              <Input value={name} autoFocus placeholder="e.g. Mid-term pool" onChange={(e) => { setName(e.target.value); setError(""); }} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>Add to bucket</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MultiFilter({
  label, value, onChange, options,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-[170px] justify-between font-normal" aria-label={label}>
          <span className="truncate text-sm">{value.length ? `${label}: ${value.length}` : `All ${label.toLowerCase()}`}</span>
          <ChevronsUpDown className="h-4 w-4 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {options.length === 0 && <div className="px-2 py-3 text-xs text-muted-foreground">Nothing to choose</div>}
          {options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm capitalize hover:bg-muted/60">
              <Checkbox
                checked={value.includes(o.value)}
                aria-label={o.label}
                onCheckedChange={(c) => onChange(c ? [...value, o.value] : value.filter((x) => x !== o.value))}
              />
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
            </label>
          ))}
        </div>
        {value.length > 0 && (
          <Button type="button" variant="ghost" size="sm" className="mt-1 h-7 w-full text-xs" onClick={() => onChange([])}>Clear</Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

function FilterSelect({
  value, onChange, placeholder, options,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[170px]"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="capitalize">{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
